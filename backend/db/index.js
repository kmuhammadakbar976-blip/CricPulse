const fs = require('fs');
const path = require('path');

let clientType = (process.env.DB_CLIENT || 'sqlite').toLowerCase();
let sqliteDb = null;
let mysqlPool = null;

function resolveSqlitePath() {
  const custom = process.env.SQLITE_PATH;
  if (custom) {
    return path.isAbsolute(custom) ? custom : path.resolve(__dirname, '..', custom);
  }
  return path.resolve(__dirname, '..', '..', 'data', 'cricpulse.db');
}

async function initDatabase() {
  if (clientType === 'mysql') {
    const mysql = require('mysql2/promise');
    const host = process.env.MYSQL_HOST || '127.0.0.1';
    const port = Number(process.env.MYSQL_PORT || 3306);
    const user = process.env.MYSQL_USER || 'root';
    const password = process.env.MYSQL_PASSWORD || '';
    const database = process.env.MYSQL_DATABASE || 'cricpulse';

    // Ensure database exists first
    const bootstrapConn = await mysql.createConnection({ host, port, user, password, multipleStatements: true });
    await bootstrapConn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await bootstrapConn.end();

    mysqlPool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 10,
      multipleStatements: true
    });

    const schemaPath = path.resolve(__dirname, '..', '..', 'database', 'mysql_schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8')
      .replace(/CREATE DATABASE IF NOT EXISTS[^;]+;/i, '')
      .replace(/USE\s+\w+;/i, '');
    await mysqlPool.query(schemaSql);
    return { client: 'mysql', location: `${host}:${port}/${database}` };
  }

  // Default: Offline zero-config SQLite via Node built-in node:sqlite
  const { DatabaseSync } = require('node:sqlite');
  const dbPath = resolveSqlitePath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec('PRAGMA foreign_keys = ON;');
  sqliteDb.exec('PRAGMA journal_mode = WAL;');

  const schemaPath = path.resolve(__dirname, '..', '..', 'database', 'sqlite_schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  sqliteDb.exec(schemaSql);

  migrateSqliteIfNeeded();

  return { client: 'sqlite', location: dbPath };
}

function migrateSqliteIfNeeded() {
  const matchMaster = sqliteDb.prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name='matches'`).get();
  if (matchMaster && !matchMaster.sql.includes("'Village'")) {
    sqliteDb.exec('PRAGMA foreign_keys = OFF;');
    sqliteDb.exec('BEGIN IMMEDIATE;');
    try {
      sqliteDb.exec(`
        CREATE TABLE matches_v2 (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          tournament_id INTEGER NULL,
          venue_id INTEGER NULL,
          team1_id INTEGER NOT NULL,
          team2_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          format TEXT NOT NULL CHECK (format IN ('Test', 'ODI', 'T20', 'Village')),
          match_mode TEXT NOT NULL DEFAULT 'international' CHECK (match_mode IN ('international', 'village')),
          players_per_side INTEGER NOT NULL DEFAULT 11,
          overs_limit INTEGER NOT NULL DEFAULT 20,
          original_overs_limit INTEGER NULL,
          rain_reduced INTEGER NOT NULL DEFAULT 0,
          rain_note TEXT DEFAULT NULL,
          status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'completed', 'cancelled')),
          match_date TEXT NOT NULL,
          toss_winner_id INTEGER NULL,
          toss_decision TEXT NULL CHECK (toss_decision IN ('bat', 'bowl') OR toss_decision IS NULL),
          winner_id INTEGER NULL,
          result_summary TEXT DEFAULT '',
          cancel_reason TEXT DEFAULT NULL,
          cancelled_at TEXT NULL,
          is_featured INTEGER DEFAULT 0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO matches_v2 (id, tournament_id, venue_id, team1_id, team2_id, title, format, overs_limit, status, match_date, toss_winner_id, toss_decision, winner_id, result_summary, cancel_reason, cancelled_at, is_featured, created_at, updated_at)
        SELECT id, tournament_id, venue_id, team1_id, team2_id, title, format, overs_limit, status, match_date, toss_winner_id, toss_decision, winner_id, result_summary, cancel_reason, cancelled_at, is_featured, created_at, updated_at FROM matches;
        DROP TABLE matches;
        ALTER TABLE matches_v2 RENAME TO matches;

        CREATE TABLE player_statistics_v2 (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          player_id INTEGER NOT NULL,
          format TEXT NOT NULL CHECK (format IN ('Test', 'ODI', 'T20', 'Village')),
          matches_played INTEGER NOT NULL DEFAULT 0,
          innings_batted INTEGER NOT NULL DEFAULT 0,
          runs_scored INTEGER NOT NULL DEFAULT 0,
          highest_score INTEGER NOT NULL DEFAULT 0,
          batting_average REAL NOT NULL DEFAULT 0.0,
          strike_rate REAL NOT NULL DEFAULT 0.0,
          centuries INTEGER NOT NULL DEFAULT 0,
          fifties INTEGER NOT NULL DEFAULT 0,
          wickets_taken INTEGER NOT NULL DEFAULT 0,
          best_bowling TEXT DEFAULT '0/0',
          bowling_average REAL NOT NULL DEFAULT 0.0,
          economy_rate REAL NOT NULL DEFAULT 0.0,
          UNIQUE (player_id, format)
        );
        INSERT INTO player_statistics_v2 SELECT * FROM player_statistics;
        DROP TABLE player_statistics;
        ALTER TABLE player_statistics_v2 RENAME TO player_statistics;
      `);
      sqliteDb.exec('COMMIT;');
    } catch (e) {
      sqliteDb.exec('ROLLBACK;');
      throw e;
    } finally {
      sqliteDb.exec('PRAGMA foreign_keys = ON;');
    }
  }
}

function normalizeParams(params = []) {
  return params.map((v) => {
    if (v === undefined) return null;
    if (typeof v === 'boolean') return v ? 1 : 0;
    return v;
  });
}

async function query(sql, params = []) {
  const safeParams = normalizeParams(params);
  if (clientType === 'mysql') {
    const [rows] = await mysqlPool.execute(sql, safeParams);
    return rows;
  }
  const stmt = sqliteDb.prepare(sql);
  return stmt.all(...safeParams);
}

async function get(sql, params = []) {
  const rows = await query(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

async function run(sql, params = []) {
  const safeParams = normalizeParams(params);
  if (clientType === 'mysql') {
    const [result] = await mysqlPool.execute(sql, safeParams);
    return { insertId: result.insertId || 0, changes: result.affectedRows || 0 };
  }
  const stmt = sqliteDb.prepare(sql);
  const info = stmt.run(...safeParams);
  return {
    insertId: Number(info.lastInsertRowid || 0),
    changes: Number(info.changes || 0)
  };
}

async function transaction(fn) {
  if (clientType === 'mysql') {
    const conn = await mysqlPool.getConnection();
    try {
      await conn.beginTransaction();
      const txApi = {
        query: async (sql, params = []) => {
          const [rows] = await conn.execute(sql, normalizeParams(params));
          return rows;
        },
        get: async (sql, params = []) => {
          const [rows] = await conn.execute(sql, normalizeParams(params));
          return rows.length > 0 ? rows[0] : null;
        },
        run: async (sql, params = []) => {
          const [res] = await conn.execute(sql, normalizeParams(params));
          return { insertId: res.insertId || 0, changes: res.affectedRows || 0 };
        }
      };
      const result = await fn(txApi);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  sqliteDb.exec('BEGIN IMMEDIATE;');
  try {
    const result = await fn({ query, get, run });
    sqliteDb.exec('COMMIT;');
    return result;
  } catch (err) {
    sqliteDb.exec('ROLLBACK;');
    throw err;
  }
}

function getDbInfo() {
  return {
    client: clientType,
    location: clientType === 'mysql' ? process.env.MYSQL_DATABASE || 'cricpulse' : resolveSqlitePath()
  };
}

async function closeDatabase() {
  if (mysqlPool) {
    await mysqlPool.end();
    mysqlPool = null;
  }
  if (sqliteDb) {
    sqliteDb.close();
    sqliteDb = null;
  }
}

module.exports = {
  initDatabase,
  query,
  get,
  run,
  transaction,
  getDbInfo,
  closeDatabase
};
