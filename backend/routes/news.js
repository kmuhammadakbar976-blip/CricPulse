const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/categories', async (req, res, next) => {
  try {
    const cats = await db.query(`SELECT * FROM article_categories ORDER BY name ASC`);
    res.json(cats);
  } catch (err) { next(err); }
});

router.post('/categories', async (req, res, next) => {
  try {
    const { name, description = '' } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Category name is required' });
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const ins = await db.run(
      `INSERT INTO article_categories (name, slug, description) VALUES (?, ?, ?)`,
      [name.trim(), slug, description]
    );
    res.status(201).json(await db.get(`SELECT * FROM article_categories WHERE id = ?`, [ins.insertId]));
  } catch (err) { next(err); }
});

router.get('/', async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];
    if (req.query.categoryId && req.query.categoryId !== 'all') {
      conditions.push('a.category_id = ?');
      params.push(Number(req.query.categoryId));
    }
    if (req.query.search) {
      conditions.push('(a.title LIKE ? OR a.summary LIKE ? OR c.name LIKE ?)');
      const q = `%${req.query.search}%`;
      params.push(q, q, q);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await db.query(
      `SELECT a.*, c.name AS category_name, c.slug AS category_slug
       FROM articles a
       JOIN article_categories c ON c.id = a.category_id
       ${where}
       ORDER BY a.is_featured DESC, a.published_at DESC, a.id DESC`,
      params
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const row = await db.get(
      `SELECT a.*, c.name AS category_name, c.slug AS category_slug, m.title AS match_title
       FROM articles a
       JOIN article_categories c ON c.id = a.category_id
       LEFT JOIN matches m ON m.id = a.match_id
       WHERE a.id = ?`,
      [Number(req.params.id)]
    );
    if (!row) return res.status(404).json({ error: 'Article not found' });
    res.json(row);
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const { category_id, match_id = null, title, summary, content, author = 'CricPulse Editorial', image_url = null, is_featured = 0 } = req.body;
    if (!category_id || !title?.trim() || !content?.trim()) {
      return res.status(400).json({ error: 'category_id, title, and content are required' });
    }
    const ins = await db.run(
      `INSERT INTO articles (category_id, match_id, title, summary, content, author, image_url, is_featured, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(category_id),
        match_id ? Number(match_id) : null,
        title.trim(),
        summary?.trim() || content.trim().slice(0, 180),
        content.trim(),
        author,
        image_url,
        is_featured ? 1 : 0,
        new Date().toISOString().slice(0, 19).replace('T', ' ')
      ]
    );
    res.status(201).json(await db.get(`SELECT * FROM articles WHERE id = ?`, [ins.insertId]));
  } catch (err) { next(err); }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const fields = ['category_id', 'match_id', 'title', 'summary', 'content', 'author', 'image_url', 'is_featured'];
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
      await db.run(`UPDATE articles SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    res.json(await db.get(`SELECT * FROM articles WHERE id = ?`, [id]));
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await db.run(`DELETE FROM articles WHERE id = ?`, [Number(req.params.id)]);
    res.json({ deleted: true, id: Number(req.params.id) });
  } catch (err) { next(err); }
});

module.exports = router;
