const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/venues', async (req, res, next) => {
  try {
    res.json(await db.query(`SELECT * FROM venues ORDER BY name ASC`));
  } catch (err) { next(err); }
});

router.get('/tournaments', async (req, res, next) => {
  try {
    res.json(await db.query(`SELECT * FROM tournaments ORDER BY start_date DESC`));
  } catch (err) { next(err); }
});

router.get('/search', async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ matches: [], players: [], teams: [], articles: [] });
    const like = `%${q}%`;
    const [matches, players, teams, articles] = await Promise.all([
      db.query(
        `SELECT m.id, m.title, m.format, m.status, t1.short_name AS team1_short, t2.short_name AS team2_short
         FROM matches m JOIN teams t1 ON t1.id = m.team1_id JOIN teams t2 ON t2.id = m.team2_id
         WHERE m.title LIKE ? OR t1.name LIKE ? OR t2.name LIKE ? LIMIT 8`,
        [like, like, like]
      ),
      db.query(
        `SELECT p.id, p.name, p.role, t.short_name AS team_short FROM players p JOIN teams t ON t.id = p.team_id WHERE p.name LIKE ? LIMIT 8`,
        [like]
      ),
      db.query(`SELECT id, name, short_name, country FROM teams WHERE name LIKE ? OR short_name LIKE ? LIMIT 8`, [like, like]),
      db.query(`SELECT id, title, author, published_at FROM articles WHERE title LIKE ? OR summary LIKE ? LIMIT 8`, [like, like])
    ]);
    res.json({ matches, players, teams, articles });
  } catch (err) { next(err); }
});

router.get('/health', async (req, res) => {
  res.json({ ok: true, db: db.getDbInfo(), timestamp: new Date().toISOString() });
});

module.exports = router;
