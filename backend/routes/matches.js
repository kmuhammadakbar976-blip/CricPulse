const express = require('express');
const db = require('../db');
const matchEngine = require('../services/matchEngine');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const matches = await matchEngine.getMatchesList({
      status: req.query.status,
      format: req.query.format,
      teamId: req.query.teamId,
      search: req.query.search
    });
    res.json(matches);
  } catch (err) { next(err); }
});

router.get('/live', async (req, res, next) => {
  try {
    res.json(await matchEngine.getMatchesList({ status: 'live' }));
  } catch (err) { next(err); }
});

router.get('/upcoming', async (req, res, next) => {
  try {
    res.json(await matchEngine.getMatchesList({ status: 'upcoming' }));
  } catch (err) { next(err); }
});

router.get('/completed', async (req, res, next) => {
  try {
    res.json(await matchEngine.getMatchesList({ status: 'completed' }));
  } catch (err) { next(err); }
});

router.get('/cancelled', async (req, res, next) => {
  try {
    res.json(await matchEngine.getMatchesList({ status: 'cancelled' }));
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const details = await matchEngine.getFullMatchDetails(Number(req.params.id));
    if (!details) return res.status(404).json({ error: 'Match not found' });
    res.json(details);
  } catch (err) { next(err); }
});

router.get('/:id/scorecard', async (req, res, next) => {
  try {
    const details = await matchEngine.getFullMatchDetails(Number(req.params.id));
    if (!details) return res.status(404).json({ error: 'Match not found' });
    res.json({ match: details.match, innings: details.innings });
  } catch (err) { next(err); }
});

router.get('/:id/commentary', async (req, res, next) => {
  try {
    const rows = await db.query(
      `SELECT c.*, i.innings_number FROM commentary c LEFT JOIN innings i ON i.id = c.innings_id WHERE c.match_id = ? ORDER BY c.id DESC`,
      [Number(req.params.id)]
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/:id/innings', async (req, res, next) => {
  try {
    const rows = await db.query(
      `SELECT i.*, bt.name AS batting_team_name, bt.short_name AS batting_short, bl.name AS bowling_team_name, bl.short_name AS bowling_short
       FROM innings i
       JOIN teams bt ON bt.id = i.batting_team_id
       JOIN teams bl ON bl.id = i.bowling_team_id
       WHERE i.match_id = ? ORDER BY i.innings_number ASC`,
      [Number(req.params.id)]
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/:id/partnerships', async (req, res, next) => {
  try {
    const rows = await db.query(
      `SELECT pt.*, p1.name AS batsman1_name, p2.name AS batsman2_name, i.innings_number
       FROM partnerships pt
       JOIN innings i ON i.id = pt.innings_id
       JOIN players p1 ON p1.id = pt.batsman1_id
       JOIN players p2 ON p2.id = pt.batsman2_id
       WHERE pt.match_id = ? ORDER BY i.innings_number ASC, pt.wicket_number ASC`,
      [Number(req.params.id)]
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      tournament_id = null,
      venue_id = null,
      team1_id,
      team2_id,
      title,
      format = 'T20',
      overs_limit,
      status = 'upcoming',
      match_date,
      toss_winner_id = null,
      toss_decision = null,
      is_featured = 0
    } = req.body;

    if (!team1_id || !team2_id || Number(team1_id) === Number(team2_id)) {
      return res.status(400).json({ error: 'Two distinct teams are required.' });
    }

    const t1 = await db.get(`SELECT * FROM teams WHERE id = ?`, [Number(team1_id)]);
    const t2 = await db.get(`SELECT * FROM teams WHERE id = ?`, [Number(team2_id)]);
    if (!t1 || !t2) return res.status(400).json({ error: 'Selected teams not found.' });

    const defaultOvers = format === 'T20' ? 20 : format === 'ODI' ? 50 : 90;
    const matchTitle = title?.trim() || `${t1.name} vs ${t2.name} - ${format}`;
    const mDate = match_date || new Date().toISOString().slice(0, 19).replace('T', ' ');

    const insertRes = await db.run(
      `INSERT INTO matches (tournament_id, venue_id, team1_id, team2_id, title, format, overs_limit, status, match_date, toss_winner_id, toss_decision, is_featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tournament_id ? Number(tournament_id) : null,
        venue_id ? Number(venue_id) : null,
        Number(team1_id),
        Number(team2_id),
        matchTitle,
        format,
        Number(overs_limit || defaultOvers),
        status,
        mDate,
        toss_winner_id ? Number(toss_winner_id) : null,
        toss_decision || null,
        is_featured ? 1 : 0
      ]
    );

    const newMatchId = insertRes.insertId;

    // Auto-populate match_squads from each team's roster
    const squadPlayers = await db.query(
      `SELECT id, team_id, role FROM players WHERE team_id IN (?, ?)`,
      [Number(team1_id), Number(team2_id)]
    );
    for (const p of squadPlayers) {
      await db.run(
        `INSERT INTO match_squads (match_id, team_id, player_id, is_playing_xi, is_keeper) VALUES (?, ?, ?, 1, ?)`,
        [newMatchId, p.team_id, p.id, p.role === 'Wicket-Keeper' ? 1 : 0]
      );
    }

    if (status === 'live') {
      const batFirst = toss_winner_id && toss_decision === 'bat'
        ? Number(toss_winner_id)
        : toss_winner_id && toss_decision === 'bowl'
          ? (Number(toss_winner_id) === Number(team1_id) ? Number(team2_id) : Number(team1_id))
          : Number(team1_id);
      await matchEngine.ensureMatchInnings(newMatchId, batFirst);
    }

    const io = req.app.get('io');
    if (io) io.emit('matches_updated', { matchId: newMatchId });

    const created = await matchEngine.getFullMatchDetails(newMatchId);
    res.status(201).json(created);
  } catch (err) { next(err); }
});

router.put('/:id', async (req, res, next) => {
  try {
    const matchId = Number(req.params.id);
    const existing = await db.get(`SELECT * FROM matches WHERE id = ?`, [matchId]);
    if (!existing) return res.status(404).json({ error: 'Match not found' });

    if (req.body.status === 'cancelled') {
      const cancelled = await matchEngine.cancelMatch(matchId, req.body.cancel_reason || req.body.result_summary, req.app.get('io'));
      return res.json(cancelled);
    }

    const fields = ['title', 'format', 'overs_limit', 'status', 'match_date', 'venue_id', 'tournament_id', 'toss_winner_id', 'toss_decision', 'winner_id', 'result_summary', 'is_featured'];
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
      params.push(matchId);
      await db.run(`UPDATE matches SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    if (req.body.status === 'live') {
      await matchEngine.ensureMatchInnings(matchId);
    }

    const io = req.app.get('io');
    const updated = await matchEngine.getFullMatchDetails(matchId);
    if (io) {
      io.to(`match_${matchId}`).emit('score_update', updated);
      io.to(`match_${matchId}`).emit('match_status_update', { matchId, status: updated.match.status, result_summary: updated.match.result_summary });
      io.emit('matches_updated', { matchId });
    }
    res.json(updated);
  } catch (err) { next(err); }
});

// Mid-match cancellation endpoint (persists status='cancelled' + reason + commentary)
router.post('/:id/cancel', async (req, res, next) => {
  try {
    const matchId = Number(req.params.id);
    const reason = req.body?.reason || req.body?.cancel_reason || 'Cancelled mid-match by administrator';
    const updated = await matchEngine.cancelMatch(matchId, reason, req.app.get('io'));
    res.json(updated);
  } catch (err) { next(err); }
});

// Start next innings manually
router.post('/:id/innings', async (req, res, next) => {
  try {
    const matchId = Number(req.params.id);
    const match = await db.get(`SELECT * FROM matches WHERE id = ?`, [matchId]);
    if (!match) return res.status(404).json({ error: 'Match not found' });

    const existing = await db.query(`SELECT * FROM innings WHERE match_id = ? ORDER BY innings_number ASC`, [matchId]);
    if (existing.length > 0) {
      const prev = existing[existing.length - 1];
      await db.run(`UPDATE innings SET is_completed = 1 WHERE id = ?`, [prev.id]);
      const nextNum = prev.innings_number + 1;
      const target = Number(req.body.target_runs || prev.total_runs + 1);
      const batId = Number(req.body.batting_team_id || prev.bowling_team_id);
      const bowlId = batId === match.team1_id ? match.team2_id : match.team1_id;
      const ins = await db.run(
        `INSERT INTO innings (match_id, innings_number, batting_team_id, bowling_team_id, target_runs) VALUES (?, ?, ?, ?, ?)`,
        [matchId, nextNum, batId, bowlId, target]
      );
      const io = req.app.get('io');
      const full = await matchEngine.getFullMatchDetails(matchId);
      if (io) io.to(`match_${matchId}`).emit('score_update', full);
      return res.status(201).json(await db.get(`SELECT * FROM innings WHERE id = ?`, [ins.insertId]));
    }

    const inn = await matchEngine.ensureMatchInnings(matchId, req.body.batting_team_id);
    res.status(201).json(inn);
  } catch (err) { next(err); }
});

router.post('/:id/balls', async (req, res, next) => {
  try {
    const matchId = Number(req.params.id);
    const result = await matchEngine.recordBallEvent(matchId, req.body, req.app.get('io'));
    res.status(201).json(result);
  } catch (err) { next(err); }
});

router.post('/:id/commentary', async (req, res, next) => {
  try {
    const matchId = Number(req.params.id);
    const { commentary_text, over_label = '0.0', event_type = 'normal', innings_id = null } = req.body;
    if (!commentary_text?.trim()) return res.status(400).json({ error: 'commentary_text is required' });
    const ins = await db.run(
      `INSERT INTO commentary (match_id, innings_id, over_label, commentary_text, event_type) VALUES (?, ?, ?, ?, ?)`,
      [matchId, innings_id, over_label, commentary_text.trim(), event_type]
    );
    const row = await db.get(`SELECT * FROM commentary WHERE id = ?`, [ins.insertId]);
    const io = req.app.get('io');
    if (io) io.to(`match_${matchId}`).emit('new_commentary', row);
    res.status(201).json(row);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const result = await matchEngine.deleteMatch(Number(req.params.id), req.app.get('io'));
    res.json(result);
  } catch (err) { next(err); }
});

module.exports = router;
