const express = require('express');
const db = require('../db');

const teamsRouter = express.Router();
const playersRouter = express.Router();

// --- TEAMS ---
teamsRouter.get('/', async (req, res, next) => {
  try {
    const teams = await db.query(
      `SELECT t.*, (SELECT COUNT(*) FROM players p WHERE p.team_id = t.id) AS player_count
       FROM teams t ORDER BY t.name ASC`
    );
    res.json(teams);
  } catch (err) { next(err); }
});

teamsRouter.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const team = await db.get(`SELECT * FROM teams WHERE id = ?`, [id]);
    if (!team) return res.status(404).json({ error: 'Team not found' });

    const players = await db.query(`SELECT * FROM players WHERE team_id = ? ORDER BY name ASC`, [id]);
    const matches = await db.query(
      `SELECT m.*, t1.short_name AS team1_short, t2.short_name AS team2_short
       FROM matches m
       JOIN teams t1 ON t1.id = m.team1_id
       JOIN teams t2 ON t2.id = m.team2_id
       WHERE m.team1_id = ? OR m.team2_id = ?
       ORDER BY m.match_date DESC`,
      [id, id]
    );
    res.json({ team, players, matches });
  } catch (err) { next(err); }
});

teamsRouter.get('/:id/players', async (req, res, next) => {
  try {
    const rows = await db.query(`SELECT * FROM players WHERE team_id = ? ORDER BY name ASC`, [Number(req.params.id)]);
    res.json(rows);
  } catch (err) { next(err); }
});

teamsRouter.post('/', async (req, res, next) => {
  try {
    const { name, short_name, country, primary_color = '#0f766e', ranking_test = null, ranking_odi = null, ranking_t20 = null, coach = '', captain_name = '', description = '' } = req.body;
    if (!name?.trim() || !short_name?.trim()) return res.status(400).json({ error: 'Team name and short_name are required' });
    const ins = await db.run(
      `INSERT INTO teams (name, short_name, country, primary_color, ranking_test, ranking_odi, ranking_t20, coach, captain_name, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name.trim(), short_name.trim().toUpperCase(), country || name.trim(), primary_color, ranking_test, ranking_odi, ranking_t20, coach, captain_name, description]
    );
    res.status(201).json(await db.get(`SELECT * FROM teams WHERE id = ?`, [ins.insertId]));
  } catch (err) { next(err); }
});

teamsRouter.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const fields = ['name', 'short_name', 'country', 'primary_color', 'ranking_test', 'ranking_odi', 'ranking_t20', 'coach', 'captain_name', 'description'];
    const updates = [];
    const params = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(req.body[f]);
      }
    }
    if (updates.length > 0) {
      params.push(id);
      await db.run(`UPDATE teams SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    res.json(await db.get(`SELECT * FROM teams WHERE id = ?`, [id]));
  } catch (err) { next(err); }
});

teamsRouter.delete('/:id', async (req, res, next) => {
  try {
    await db.run(`DELETE FROM teams WHERE id = ?`, [Number(req.params.id)]);
    res.json({ deleted: true, id: Number(req.params.id) });
  } catch (err) { next(err); }
});

// --- PLAYERS ---
playersRouter.get('/', async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];
    if (req.query.teamId && req.query.teamId !== 'all') {
      conditions.push('p.team_id = ?');
      params.push(Number(req.query.teamId));
    }
    if (req.query.role && req.query.role !== 'all') {
      conditions.push('p.role = ?');
      params.push(req.query.role);
    }
    if (req.query.search) {
      conditions.push('(p.name LIKE ? OR t.name LIKE ?)');
      const q = `%${req.query.search}%`;
      params.push(q, q);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await db.query(
      `SELECT p.*, t.name AS team_name, t.short_name AS team_short, t.primary_color AS team_color
       FROM players p
       JOIN teams t ON t.id = p.team_id
       ${where}
       ORDER BY p.name ASC`,
      params
    );
    res.json(rows);
  } catch (err) { next(err); }
});

playersRouter.get('/compare', async (req, res, next) => {
  try {
    const p1Id = Number(req.query.p1);
    const p2Id = Number(req.query.p2);
    const format = req.query.format || 'T20';
    if (!p1Id || !p2Id) return res.status(400).json({ error: 'p1 and p2 query parameters are required' });

    const fetchPlayerWithStats = async (pid) => {
      const player = await db.get(
        `SELECT p.*, t.name AS team_name, t.short_name AS team_short, t.primary_color AS team_color
         FROM players p JOIN teams t ON t.id = p.team_id WHERE p.id = ?`,
        [pid]
      );
      if (!player) return null;
      const stats = await db.get(
        `SELECT * FROM player_statistics WHERE player_id = ? AND format = ?`,
        [pid, format]
      );
      return { player, stats: stats || null };
    };

    const [first, second] = await Promise.all([fetchPlayerWithStats(p1Id), fetchPlayerWithStats(p2Id)]);
    if (!first || !second) return res.status(404).json({ error: 'One or both players not found' });
    res.json({ format, player1: first, player2: second });
  } catch (err) { next(err); }
});

playersRouter.get('/stats/leaderboard', async (req, res, next) => {
  try {
    const format = req.query.format || 'T20';
    const rows = await db.query(
      `SELECT ps.*, p.name, p.role, p.nationality, t.short_name AS team_short, t.primary_color AS team_color
       FROM player_statistics ps
       JOIN players p ON p.id = ps.player_id
       JOIN teams t ON t.id = p.team_id
       WHERE ps.format = ?
       ORDER BY ps.runs_scored DESC`,
      [format]
    );
    res.json(rows);
  } catch (err) { next(err); }
});

playersRouter.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const player = await db.get(
      `SELECT p.*, t.name AS team_name, t.short_name AS team_short, t.primary_color AS team_color
       FROM players p JOIN teams t ON t.id = p.team_id WHERE p.id = ?`,
      [id]
    );
    if (!player) return res.status(404).json({ error: 'Player not found' });

    const stats = await db.query(`SELECT * FROM player_statistics WHERE player_id = ?`, [id]);
    const recentBatting = await db.query(
      `SELECT bp.runs, bp.balls_faced, bp.fours, bp.sixes, bp.dismissal_text, m.id AS match_id, m.title AS match_title, m.format, m.match_date
       FROM batting_performances bp
       JOIN matches m ON m.id = bp.match_id
       WHERE bp.player_id = ?
       ORDER BY m.match_date DESC LIMIT 5`,
      [id]
    );
    const recentBowling = await db.query(
      `SELECT bw.overs_decimal, bw.runs_conceded, bw.wickets, bw.economy_rate, m.id AS match_id, m.title AS match_title, m.format, m.match_date
       FROM bowling_performances bw
       JOIN matches m ON m.id = bw.match_id
       WHERE bw.player_id = ?
       ORDER BY m.match_date DESC LIMIT 5`,
      [id]
    );
    res.json({ player, stats, recentBatting, recentBowling });
  } catch (err) { next(err); }
});

playersRouter.get('/:id/stats', async (req, res, next) => {
  try {
    const rows = await db.query(`SELECT * FROM player_statistics WHERE player_id = ?`, [Number(req.params.id)]);
    res.json(rows);
  } catch (err) { next(err); }
});

playersRouter.post('/', async (req, res, next) => {
  try {
    const { team_id, name, short_name = '', nationality, role = 'Batsman', batting_style = 'Right-handed', bowling_style = 'None', jersey_number = null, bio = '' } = req.body;
    if (!team_id || !name?.trim()) return res.status(400).json({ error: 'team_id and name are required' });
    const team = await db.get(`SELECT * FROM teams WHERE id = ?`, [Number(team_id)]);
    if (!team) return res.status(400).json({ error: 'Team not found' });

    const ins = await db.run(
      `INSERT INTO players (team_id, name, short_name, nationality, role, batting_style, bowling_style, jersey_number, bio)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [Number(team_id), name.trim(), short_name || name.trim().split(' ').pop(), nationality || team.country, role, batting_style, bowling_style, jersey_number, bio]
    );
    for (const fmt of ['Test', 'ODI', 'T20']) {
      await db.run(`INSERT INTO player_statistics (player_id, format) VALUES (?, ?)`, [ins.insertId, fmt]);
    }
    res.status(201).json(await db.get(`SELECT * FROM players WHERE id = ?`, [ins.insertId]));
  } catch (err) { next(err); }
});

playersRouter.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const fields = ['team_id', 'name', 'short_name', 'nationality', 'role', 'batting_style', 'bowling_style', 'jersey_number', 'bio'];
    const updates = [];
    const params = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(req.body[f]);
      }
    }
    if (updates.length > 0) {
      params.push(id);
      await db.run(`UPDATE players SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    res.json(await db.get(`SELECT * FROM players WHERE id = ?`, [id]));
  } catch (err) { next(err); }
});

playersRouter.put('/:id/stats', async (req, res, next) => {
  try {
    const playerId = Number(req.params.id);
    const format = req.body.format || 'T20';
    const existing = await db.get(`SELECT * FROM player_statistics WHERE player_id = ? AND format = ?`, [playerId, format]);
    if (!existing) {
      await db.run(`INSERT INTO player_statistics (player_id, format) VALUES (?, ?)`, [playerId, format]);
    }
    const fields = ['matches_played', 'innings_batted', 'runs_scored', 'highest_score', 'batting_average', 'strike_rate', 'centuries', 'fifties', 'wickets_taken', 'best_bowling', 'bowling_average', 'economy_rate'];
    const updates = [];
    const params = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(req.body[f]);
      }
    }
    if (updates.length > 0) {
      params.push(playerId, format);
      await db.run(`UPDATE player_statistics SET ${updates.join(', ')} WHERE player_id = ? AND format = ?`, params);
    }
    res.json(await db.get(`SELECT * FROM player_statistics WHERE player_id = ? AND format = ?`, [playerId, format]));
  } catch (err) { next(err); }
});

playersRouter.delete('/:id', async (req, res, next) => {
  try {
    await db.run(`DELETE FROM players WHERE id = ?`, [Number(req.params.id)]);
    res.json({ deleted: true, id: Number(req.params.id) });
  } catch (err) { next(err); }
});

module.exports = { teamsRouter, playersRouter };
