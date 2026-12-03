const db = require('../db');

const PAR_RUN_RATE = {
  T20: 8.2,
  ODI: 5.6,
  Test: 3.4
};

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function round2(val) {
  return Math.round((Number(val) || 0) * 100) / 100;
}

function ballsToOversDecimal(legalBalls) {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return Number(`${completed}.${rem}`);
}

function computeRates(innings, format, oversLimit) {
  const totalBallsLimit = (oversLimit || (format === 'T20' ? 20 : format === 'ODI' ? 50 : 90)) * 6;
  const legalBalls = Number(innings?.legal_balls || 0);
  const totalRuns = Number(innings?.total_runs || 0);
  const crr = legalBalls > 0 ? (totalRuns * 6) / legalBalls : 0;

  let rrr = 0;
  const ballsRemaining = Math.max(0, totalBallsLimit - legalBalls);
  if (innings?.target_runs && Number(innings.target_runs) > 0) {
    const runsNeeded = Math.max(0, Number(innings.target_runs) - totalRuns);
    rrr = ballsRemaining > 0 ? (runsNeeded * 6) / ballsRemaining : runsNeeded > 0 ? 99.99 : 0;
  }

  return {
    crr: round2(crr),
    rrr: round2(rrr),
    ballsRemaining,
    oversRemaining: ballsToOversDecimal(ballsRemaining)
  };
}

/**
 * Transparent rule-based win probability model (Section 2.9.A)
 */
function calculateWinProbability(match, inningsList = []) {
  if (!match) {
    return { team1WinProb: 50, team2WinProb: 50, drawProb: 0, crr: 0, rrr: 0, summary: '' };
  }

  if (match.status === 'cancelled') {
    return {
      team1WinProb: 0,
      team2WinProb: 0,
      drawProb: 100,
      crr: 0,
      rrr: 0,
      summary: `Match cancelled${match.cancel_reason ? `: ${match.cancel_reason}` : ''}. No result.`
    };
  }

  if (match.status === 'completed') {
    if (match.winner_id === match.team1_id) {
      return { team1WinProb: 100, team2WinProb: 0, drawProb: 0, crr: 0, rrr: 0, summary: match.result_summary || 'Match completed.' };
    }
    if (match.winner_id === match.team2_id) {
      return { team1WinProb: 0, team2WinProb: 100, drawProb: 0, crr: 0, rrr: 0, summary: match.result_summary || 'Match completed.' };
    }
    return { team1WinProb: 0, team2WinProb: 0, drawProb: 100, crr: 0, rrr: 0, summary: match.result_summary || 'Match drawn/tied.' };
  }

  const activeInnings = inningsList[inningsList.length - 1] || null;
  if (!activeInnings || match.status === 'upcoming') {
    return {
      team1WinProb: match.format === 'Test' ? 40 : 50,
      team2WinProb: match.format === 'Test' ? 40 : 50,
      drawProb: match.format === 'Test' ? 20 : 0,
      crr: 0,
      rrr: 0,
      summary: 'Pre-match even contest based on format baseline.'
    };
  }

  const { crr, rrr, ballsRemaining } = computeRates(activeInnings, match.format, match.overs_limit);
  const wicketsInHand = Math.max(0, 10 - Number(activeInnings.total_wickets || 0));
  const parRR = PAR_RUN_RATE[match.format] || 6.0;
  const battingIsTeam1 = activeInnings.batting_team_id === match.team1_id;

  let battingWinProb = 50;
  let drawProb = match.format === 'Test' ? 18 : 0;

  if (activeInnings.target_runs && Number(activeInnings.target_runs) > 0) {
    const runsNeeded = Number(activeInnings.target_runs) - Number(activeInnings.total_runs || 0);
    if (runsNeeded <= 0) {
      battingWinProb = 100;
    } else if (wicketsInHand <= 0 || ballsRemaining <= 0) {
      battingWinProb = 0;
    } else {
      // Compare required run rate vs par/current scoring ability and wickets in hand
      const pressureDelta = parRR - rrr; // positive means RRR is easier than par
      const momentumDelta = crr - rrr;
      const wicketBonus = (wicketsInHand - 5) * 3.8;
      const score = 52 + pressureDelta * 5.2 + momentumDelta * 2.4 + wicketBonus;
      battingWinProb = clamp(score, 3, 97);
    }
  } else {
    // First innings: compare CRR against par and wickets preserved
    const rateAdvantage = (crr - parRR) * 4.5;
    const wicketFactor = (wicketsInHand - 6.5) * 3.2;
    battingWinProb = clamp(50 + rateAdvantage + wicketFactor, 15, 85);
  }

  if (match.format === 'Test') {
    const scale = (100 - drawProb) / 100;
    const t1 = battingIsTeam1 ? battingWinProb * scale : (100 - battingWinProb) * scale;
    const t2 = 100 - drawProb - t1;
    return {
      team1WinProb: round2(t1),
      team2WinProb: round2(t2),
      drawProb: round2(drawProb),
      crr,
      rrr,
      summary: `Live Test projection: CRR ${crr}, ${wicketsInHand} wickets in hand.`
    };
  }

  const team1WinProb = round2(battingIsTeam1 ? battingWinProb : 100 - battingWinProb);
  const team2WinProb = round2(100 - team1WinProb);
  const favorite = team1WinProb >= team2WinProb ? 'Team 1' : 'Team 2';
  const summary = activeInnings.target_runs
    ? `Chase state: CRR ${crr}, RRR ${rrr}, ${wicketsInHand} wickets remaining (${favorite} favored).`
    : `1st innings: CRR ${crr} vs ${parRR} par, ${wicketsInHand} wickets remaining.`;

  return { team1WinProb, team2WinProb, drawProb: 0, crr, rrr, summary };
}

/**
 * Generates rule-based automatic match insights (Section 2.9.C)
 */
async function generateMatchInsights(matchId) {
  const match = await db.get(
    `SELECT m.*, t1.name AS team1_name, t1.short_name AS team1_short,
            t2.name AS team2_name, t2.short_name AS team2_short
     FROM matches m
     JOIN teams t1 ON t1.id = m.team1_id
     JOIN teams t2 ON t2.id = m.team2_id
     WHERE m.id = ?`,
    [matchId]
  );
  if (!match) return [];

  if (match.status === 'cancelled') {
    return [
      {
        type: 'warning',
        title: 'Match Cancelled',
        message: `${match.title} was cancelled mid-schedule${match.cancel_reason ? ` (${match.cancel_reason})` : ''}.`
      },
      {
        type: 'info',
        title: 'Points & Status',
        message: 'No result recorded; all scorecard entries up to the interruption remain archived in the backend.'
      }
    ];
  }

  const inningsList = await db.query(
    `SELECT i.*, bt.short_name AS batting_short, bt.name AS batting_name,
            bl.short_name AS bowling_short, bl.name AS bowling_name
     FROM innings i
     JOIN teams bt ON bt.id = i.batting_team_id
     JOIN teams bl ON bl.id = i.bowling_team_id
     WHERE i.match_id = ?
     ORDER BY i.innings_number ASC`,
    [matchId]
  );

  if (inningsList.length === 0 || match.status === 'upcoming') {
    return [
      {
        type: 'info',
        title: 'Pre-Match Outlook',
        message: `${match.team1_name} vs ${match.team2_name} (${match.format}) is scheduled. Live insights activate once play starts.`
      }
    ];
  }

  const active = inningsList[inningsList.length - 1];
  const { crr, rrr, ballsRemaining } = computeRates(active, match.format, match.overs_limit);
  const parRR = PAR_RUN_RATE[match.format] || 6.0;
  const insights = [];

  const momentumRows = await db.query(
    `SELECT * FROM match_momentum WHERE match_id = ? AND innings_id = ? ORDER BY over_number ASC`,
    [matchId, active.id]
  );

  if (momentumRows.length >= 2) {
    const recent = momentumRows.slice(-3);
    const recentRuns = recent.reduce((acc, r) => acc + Number(r.runs_in_over || 0), 0);
    const recentRR = recentRuns / recent.length;
    const recentWickets = recent.reduce((acc, r) => acc + Number(r.wickets_in_over || 0), 0);
    const recentBoundaries = recent.reduce((acc, r) => acc + Number(r.boundaries_in_over || 0), 0);

    if (recentRR < crr - 1.2) {
      insights.push({
        type: 'warning',
        title: 'Scoring Rate Dip',
        message: `${active.batting_short}'s scoring rate has decreased to ${round2(recentRR)} RPO over the last ${recent.length} overs (overall ${crr} RPO).`
      });
    } else if (recentRR > crr + 1.5) {
      insights.push({
        type: 'positive',
        title: 'Scoring Acceleration',
        message: `${active.batting_short} has accelerated to ${round2(recentRR)} RPO across the last ${recent.length} overs with ${recentBoundaries} boundaries.`
      });
    }

    if (recentRuns <= recent.length * 4.5 && recentWickets >= 1) {
      insights.push({
        type: 'info',
        title: 'Bowling Control',
        message: `${active.bowling_short} has controlled the last ${recent.length} overs, conceding only ${recentRuns} runs while taking ${recentWickets} wicket(s).`
      });
    }

    const lastOver = momentumRows[momentumRows.length - 1];
    if (lastOver && Number(lastOver.wickets_in_over) > 0) {
      insights.push({
        type: 'alert',
        title: 'Wicket Momentum Shift',
        message: `A wicket in over ${lastOver.over_number} has significantly changed the match situation in ${active.bowling_short}'s favor.`
      });
    }
  }

  if (active.target_runs && Number(active.target_runs) > 0 && match.status === 'live') {
    const runsNeeded = Math.max(0, Number(active.target_runs) - Number(active.total_runs));
    if (rrr > crr + 1.5) {
      insights.push({
        type: 'warning',
        title: 'Required Rate Pressure',
        message: `${active.batting_short} needs ${runsNeeded} runs off ${ballsRemaining} balls and must lift its scoring rate from ${crr} to ${rrr} RPO.`
      });
    } else if (runsNeeded > 0) {
      insights.push({
        type: 'positive',
        title: 'Chase Under Control',
        message: `${active.batting_short} requires ${runsNeeded} off ${ballsRemaining} balls (RRR ${rrr} vs CRR ${crr}) with ${10 - active.total_wickets} wickets in hand.`
      });
    }
  } else if (match.status === 'live') {
    if (crr >= parRR + 0.8) {
      insights.push({
        type: 'positive',
        title: 'Above Par Scoring',
        message: `${active.batting_short} is scoring at ${crr} RPO, comfortably above the ${match.format} par rate of ${parRR} RPO.`
      });
    } else if (crr < parRR - 0.8 && active.legal_balls >= 18) {
      insights.push({
        type: 'warning',
        title: 'Below Par Tempo',
        message: `${active.batting_short} is scoring at ${crr} RPO against a ${match.format} par of ${parRR} RPO and needs boundaries soon.`
      });
    }
  }

  if (match.status === 'completed' && match.result_summary) {
    insights.unshift({
      type: 'positive',
      title: 'Final Result',
      message: match.result_summary
    });
  }

  if (insights.length === 0) {
    insights.push({
      type: 'info',
      title: 'Balanced Contest',
      message: `${active.batting_short} is ${active.total_runs}/${active.total_wickets} (${active.overs_decimal} ov) with a current run rate of ${crr}.`
    });
  }

  return insights;
}

/**
 * Rebuilds match_momentum for all overs in an innings and records latest match_predictions snapshot
 */
async function recalculateMatchAnalytics(matchId) {
  const match = await db.get(`SELECT * FROM matches WHERE id = ?`, [matchId]);
  if (!match) return null;

  const inningsList = await db.query(
    `SELECT * FROM innings WHERE match_id = ? ORDER BY innings_number ASC`,
    [matchId]
  );

  const parRR = PAR_RUN_RATE[match.format] || 6.0;

  for (const inn of inningsList) {
    const balls = await db.query(
      `SELECT * FROM ball_events WHERE match_id = ? AND innings_id = ? ORDER BY over_number ASC, ball_number ASC, id ASC`,
      [matchId, inn.id]
    );

    if (balls.length > 0) {
      await db.run(`DELETE FROM match_momentum WHERE match_id = ? AND innings_id = ?`, [matchId, inn.id]);

      const byOver = new Map();
      for (const b of balls) {
        const overNo = Number(b.over_number);
        if (!byOver.has(overNo)) {
          byOver.set(overNo, { runs: 0, wickets: 0, boundaries: 0 });
        }
        const entry = byOver.get(overNo);
        entry.runs += Number(b.runs_batsman || 0) + Number(b.extras || 0);
        if (b.is_wicket) entry.wickets += 1;
        if (b.is_four || b.is_six) entry.boundaries += 1;
      }

      for (const [overNo, stats] of [...byOver.entries()].sort((a, b) => a[0] - b[0])) {
        const momentumScore = round2((stats.runs - parRR) * 2.5 + stats.boundaries * 3 - stats.wickets * 12);
        const notes = [];
        if (stats.wickets > 0) notes.push(`${stats.wickets}W`);
        if (stats.boundaries > 0) notes.push(`${stats.boundaries} boundary(s)`);
        if (stats.runs >= 12) notes.push('Big over');
        if (stats.runs <= 3 && stats.wickets === 0) notes.push('Tight over');

        await db.run(
          `INSERT INTO match_momentum (match_id, innings_id, over_number, batting_team_id, runs_in_over, wickets_in_over, boundaries_in_over, momentum_score, event_note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [matchId, inn.id, overNo, inn.batting_team_id, stats.runs, stats.wickets, stats.boundaries, momentumScore, notes.join(', ') || 'Steady over']
        );
      }
    }
  }

  const prob = calculateWinProbability(match, inningsList);
  const active = inningsList[inningsList.length - 1] || null;
  const overNum = active ? Math.floor(Number(active.legal_balls || 0) / 6) : 0;

  await db.run(
    `INSERT INTO match_predictions (match_id, innings_id, over_number, team1_win_prob, team2_win_prob, draw_prob, current_run_rate, required_run_rate, insight_summary)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      matchId,
      active ? active.id : null,
      overNum,
      prob.team1WinProb,
      prob.team2WinProb,
      prob.drawProb,
      prob.crr,
      prob.rrr,
      prob.summary
    ]
  );

  const insights = await generateMatchInsights(matchId);
  const predictions = await db.query(
    `SELECT * FROM match_predictions WHERE match_id = ? ORDER BY id ASC`,
    [matchId]
  );
  const momentum = await db.query(
    `SELECT mm.*, t.short_name AS batting_short FROM match_momentum mm
     JOIN teams t ON t.id = mm.batting_team_id
     WHERE mm.match_id = ? ORDER BY mm.innings_id ASC, mm.over_number ASC`,
    [matchId]
  );

  return {
    matchId: Number(matchId),
    latestProbability: prob,
    probabilityTimeline: predictions,
    momentumTimeline: momentum,
    insights
  };
}

async function getMatchAnalytics(matchId) {
  const match = await db.get(
    `SELECT m.*, t1.name AS team1_name, t1.short_name AS team1_short, t1.primary_color AS team1_color,
            t2.name AS team2_name, t2.short_name AS team2_short, t2.primary_color AS team2_color
     FROM matches m
     JOIN teams t1 ON t1.id = m.team1_id
     JOIN teams t2 ON t2.id = m.team2_id
     WHERE m.id = ?`,
    [matchId]
  );
  if (!match) return null;

  const inningsList = await db.query(
    `SELECT * FROM innings WHERE match_id = ? ORDER BY innings_number ASC`,
    [matchId]
  );
  const latestProbability = calculateWinProbability(match, inningsList);
  const probabilityTimeline = await db.query(
    `SELECT * FROM match_predictions WHERE match_id = ? ORDER BY id ASC`,
    [matchId]
  );
  const momentumTimeline = await db.query(
    `SELECT mm.*, t.short_name AS batting_short FROM match_momentum mm
     JOIN teams t ON t.id = mm.batting_team_id
     WHERE mm.match_id = ? ORDER BY mm.innings_id ASC, mm.over_number ASC`,
    [matchId]
  );
  const insights = await generateMatchInsights(matchId);

  return {
    match,
    latestProbability,
    probabilityTimeline,
    momentumTimeline,
    insights
  };
}

module.exports = {
  calculateWinProbability,
  generateMatchInsights,
  recalculateMatchAnalytics,
  getMatchAnalytics,
  computeRates,
  ballsToOversDecimal,
  round2
};
