const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const rows = await db.query(
      `SELECT s.*, m.title AS match_title, m.format, m.status AS match_status,
              t1.short_name AS team1_short, t2.short_name AS team2_short
       FROM streams s
       JOIN matches m ON m.id = s.match_id
       JOIN teams t1 ON t1.id = m.team1_id
       JOIN teams t2 ON t2.id = m.team2_id
       ORDER BY CASE s.status WHEN 'live' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END, s.id DESC`
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/match/:id', async (req, res, next) => {
  try {
    const stream = await db.get(
      `SELECT s.*, m.title AS match_title, m.status AS match_status
       FROM streams s
       JOIN matches m ON m.id = s.match_id
       WHERE s.match_id = ?
       ORDER BY s.id DESC LIMIT 1`,
      [Number(req.params.id)]
    );
    if (!stream) return res.status(404).json({ error: 'No stream configured for this match' });
    res.json(stream);
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      match_id,
      title,
      stream_url,
      stream_type = 'demo',
      quality_options = '1080p,720p,480p,360p',
      status = 'live',
      fallback_message = 'Stream currently unavailable. Follow live ball-by-ball updates below.'
    } = req.body;
    if (!match_id || !title || !stream_url) {
      return res.status(400).json({ error: 'match_id, title, and stream_url are required' });
    }
    const ins = await db.run(
      `INSERT INTO streams (match_id, title, stream_url, stream_type, quality_options, status, fallback_message)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [Number(match_id), title, stream_url, stream_type, quality_options, status, fallback_message]
    );
    res.status(201).json(await db.get(`SELECT * FROM streams WHERE id = ?`, [ins.insertId]));
  } catch (err) { next(err); }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const fields = ['title', 'stream_url', 'stream_type', 'quality_options', 'status', 'fallback_message'];
    const updates = [];
    const params = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(req.body[f]);
      }
    }
    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(id);
      await db.run(`UPDATE streams SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    res.json(await db.get(`SELECT * FROM streams WHERE id = ?`, [id]));
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await db.run(`DELETE FROM streams WHERE id = ?`, [Number(req.params.id)]);
    res.json({ deleted: true, id: Number(req.params.id) });
  } catch (err) { next(err); }
});

module.exports = router;
