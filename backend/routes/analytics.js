const express = require('express');
const analyticsEngine = require('../services/analyticsEngine');

const router = express.Router();

router.get('/:matchId', async (req, res, next) => {
  try {
    const data = await analyticsEngine.getMatchAnalytics(Number(req.params.matchId));
    if (!data) return res.status(404).json({ error: 'Match not found' });
    res.json(data);
  } catch (err) { next(err); }
});

router.get('/:matchId/momentum', async (req, res, next) => {
  try {
    const data = await analyticsEngine.getMatchAnalytics(Number(req.params.matchId));
    if (!data) return res.status(404).json({ error: 'Match not found' });
    res.json(data.momentumTimeline);
  } catch (err) { next(err); }
});

router.get('/:matchId/probability', async (req, res, next) => {
  try {
    const data = await analyticsEngine.getMatchAnalytics(Number(req.params.matchId));
    if (!data) return res.status(404).json({ error: 'Match not found' });
    res.json({
      latest: data.latestProbability,
      timeline: data.probabilityTimeline
    });
  } catch (err) { next(err); }
});

router.get('/:matchId/insights', async (req, res, next) => {
  try {
    const insights = await analyticsEngine.generateMatchInsights(Number(req.params.matchId));
    res.json(insights);
  } catch (err) { next(err); }
});

module.exports = router;
