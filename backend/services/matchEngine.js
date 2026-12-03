const db = require('../db');
const { recalculateMatchAnalytics, ballsToOversDecimal, computeRates, round2 } = require('./analyticsEngine');

async function getMatchesList(filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.status && filters.status !== 'all') {
    conditions.push('m.status = ?');
    params.push(filters.status);
  }
  if (filters.format && filters.format !== 'all') {
    conditions.push('m.format = ?');
    params.push(filters.format);
  }
  if (filters.teamId) {
    conditions.push('(m.team1_id = ? OR m.team2_id = ?)');
    params.push(Number(filters.teamId), Number(filters.teamId));
  }
  if (filters.search) {
    conditions.push('(m.title LIKE ? OR t1.name LIKE ? OR t2.name LIKE ? OR v.name LIKE ?)');
    const q = `%${filters.search}%`;
    params.push(q, q, q, q);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const matches = await db.query(
    `SELECT m.*,
            t1.name AS team1_name, t1.short_name AS team1_short, t1.primary_color AS team1_color, t1.logo_url AS team1_logo,
            t2.name AS team2_name, t2.short_name AS team2_short, t2.primary_color AS team2_color, t2.logo_url AS team2_logo,
            v.name AS venue_name, v.city AS venue_city, v.country AS venue_country,
            tr.name AS tournament_name, tr.short_name AS tournament_short,
            tw.short_name AS toss_winner_short,
            wn.short_name AS winner_short
     FROM matches m
     JOIN teams t1 ON t1.id = m.team1_id
     JOIN teams t2 ON t2.id = m.team2_id
     LEFT JOIN venues v ON v.id = m.venue_id
     LEFT JOIN tournaments tr ON tr.id = m.tournament_id
     LEFT JOIN teams tw ON tw.id = m.toss_winner_id
     LEFT JOIN teams wn ON wn.id = m.winner_id
     ${where}
     ORDER BY CASE m.status WHEN 'live' THEN 0 WHEN 'upcoming' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END,
              m.match_date DESC, m.id DESC`,
    params
  );

  for (const m of matches) {
    m.innings = await db.query(
      `SELECT i.*, t.short_name AS batting_short, t.name AS batting_name
       FROM innings i
       JOIN teams t ON t.id = i.batting_team_id
       WHERE i.match_id = ?
       ORDER BY i.innings_number ASC`,
      [m.id]
    );
    const activeInn = m.innings[m.innings.length - 1];
    if (activeInn) {
      const rates = computeRates(activeInn, m.format, m.overs_limit);
      m.current_run_rate = rates.crr;
      m.required_run_rate = rates.rrr;
    } else {
      m.current_run_rate = 0;
      m.required_run_rate = 0;
    }
  }

  return matches;
}

async function getFullMatchDetails(matchId) {
  const match = await db.get(
    `SELECT m.*,
            t1.name AS team1_name, t1.short_name AS team1_short, t1.primary_color AS team1_color, t1.logo_url AS team1_logo,
            t2.name AS team2_name, t2.short_name AS team2_short, t2.primary_color AS team2_color, t2.logo_url AS team2_logo,
            v.name AS venue_name, v.city AS venue_city, v.country AS venue_country, v.pitch_type AS venue_pitch,
            tr.name AS tournament_name, tr.short_name AS tournament_short,
            tw.name AS toss_winner_name, tw.short_name AS toss_winner_short,
            wn.name AS winner_name, wn.short_name AS winner_short
     FROM matches m
     JOIN teams t1 ON t1.id = m.team1_id
     JOIN teams t2 ON t2.id = m.team2_id
     LEFT JOIN venues v ON v.id = m.venue_id
     LEFT JOIN tournaments tr ON tr.id = m.tournament_id
     LEFT JOIN teams tw ON tw.id = m.toss_winner_id
     LEFT JOIN teams wn ON wn.id = m.winner_id
     WHERE m.id = ?`,
    [matchId]
  );
  if (!match) return null;

  const innings = await db.query(
    `SELECT i.*, bt.name AS batting_team_name, bt.short_name AS batting_short,
            bl.name AS bowling_team_name, bl.short_name AS bowling_short
     FROM innings i
     JOIN teams bt ON bt.id = i.batting_team_id
     JOIN teams bl ON bl.id = i.bowling_team_id
     WHERE i.match_id = ?
     ORDER BY i.innings_number ASC`,
    [matchId]
  );

  for (const inn of innings) {
    inn.rates = computeRates(inn, match.format, match.overs_limit);
    inn.batting = await db.query(
      `SELECT bp.*, p.name AS player_name, p.short_name AS player_short, p.role
       FROM batting_performances bp
       JOIN players p ON p.id = bp.player_id
       WHERE bp.innings_id = ?
       ORDER BY bp.batting_order ASC, bp.id ASC`,
      [inn.id]
    );
    inn.bowling = await db.query(
      `SELECT bw.*, p.name AS player_name, p.short_name AS player_short, p.bowling_style
       FROM bowling_performances bw
       JOIN players p ON p.id = bw.player_id
       WHERE bw.innings_id = ?
       ORDER BY bw.id ASC`,
      [inn.id]
    );
    inn.partnerships = await db.query(
      `SELECT pt.*, p1.name AS batsman1_name, p2.name AS batsman2_name
       FROM partnerships pt
       JOIN players p1 ON p1.id = pt.batsman1_id
       JOIN players p2 ON p2.id = pt.batsman2_id
       WHERE pt.innings_id = ?
       ORDER BY pt.wicket_number ASC, pt.id ASC`,
      [inn.id]
    );
    inn.fallOfWickets = await db.query(
      `SELECT be.over_number, be.ball_number, be.total_runs_after, be.total_wickets_after,
              be.wicket_type, p.name AS dismissed_player_name
       FROM ball_events be
       LEFT JOIN players p ON p.id = be.dismissed_player_id
       WHERE be.innings_id = ? AND be.is_wicket = 1
       ORDER BY be.total_wickets_after ASC, be.id ASC`,
      [inn.id]
    );
  }

  const commentary = await db.query(
    `SELECT c.*, i.innings_number
     FROM commentary c
     LEFT JOIN innings i ON i.id = c.innings_id
     WHERE c.match_id = ?
     ORDER BY c.id DESC
     LIMIT 120`,
    [matchId]
  );

  const squads = await db.query(
    `SELECT ms.*, p.name AS player_name, p.role, p.batting_style, p.bowling_style, t.short_name AS team_short
     FROM match_squads ms
     JOIN players p ON p.id = ms.player_id
     JOIN teams t ON t.id = ms.team_id
     WHERE ms.match_id = ?
     ORDER BY ms.team_id ASC, ms.is_captain DESC, ms.id ASC`,
    [matchId]
  );

  const stream = await db.get(`SELECT * FROM streams WHERE match_id = ? ORDER BY id DESC LIMIT 1`, [matchId]);
  const latestPrediction = await db.get(
    `SELECT * FROM match_predictions WHERE match_id = ? ORDER BY id DESC LIMIT 1`,
    [matchId]
  );

  return {
    match,
    innings,
    commentary,
    squads,
    stream,
    latestPrediction
  };
}

/**
 * Ensures initial innings & squads exist when a match is created or started live
 */
async function ensureMatchInnings(matchId, battingTeamId = null) {
  const match = await db.get(`SELECT * FROM matches WHERE id = ?`, [matchId]);
  if (!match) throw new Error('Match not found');

  const existingInnings = await db.query(`SELECT * FROM innings WHERE match_id = ? ORDER BY innings_number ASC`, [matchId]);
  if (existingInnings.length > 0) return existingInnings[existingInnings.length - 1];

  const batId = Number(battingTeamId || match.toss_winner_id || match.team1_id);
  const bowlId = batId === match.team1_id ? match.team2_id : match.team1_id;

  const res = await db.run(
    `INSERT INTO innings (match_id, innings_number, batting_team_id, bowling_team_id) VALUES (?, 1, ?, ?)`,
    [matchId, batId, bowlId]
  );
  return db.get(`SELECT * FROM innings WHERE id = ?`, [res.insertId]);
}

/**
 * Records a ball-by-ball delivery, updates scorecards, partnerships, commentary, analytics & broadcasts
 */
async function recordBallEvent(matchId, payload, io = null) {
  const match = await db.get(`SELECT * FROM matches WHERE id = ?`, [matchId]);
  if (!match) {
    const err = new Error('Match not found');
    err.statusCode = 404;
    throw err;
  }
  if (match.status === 'cancelled') {
    const err = new Error('Cannot record delivery: this match was cancelled.');
    err.statusCode = 400;
    throw err;
  }
  if (match.status === 'completed') {
    const err = new Error('Cannot record delivery: this match is already completed.');
    err.statusCode = 400;
    throw err;
  }

  // Automatically promote upcoming match to live on first ball
  if (match.status === 'upcoming') {
    await db.run(`UPDATE matches SET status = 'live', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [matchId]);
  }

  let innings = payload.innings_id
    ? await db.get(`SELECT * FROM innings WHERE id = ? AND match_id = ?`, [payload.innings_id, matchId])
    : await db.get(`SELECT * FROM innings WHERE match_id = ? AND is_completed = 0 ORDER BY innings_number DESC LIMIT 1`, [matchId]);

  if (!innings) {
    innings = await ensureMatchInnings(matchId, payload.batting_team_id);
  }

  const batsmanId = Number(payload.batsman_id);
  const nonStrikerId = payload.non_striker_id ? Number(payload.non_striker_id) : null;
  const bowlerId = Number(payload.bowler_id);
  if (!batsmanId || !bowlerId) {
    const err = new Error('batsman_id and bowler_id are required');
    err.statusCode = 400;
    throw err;
  }

  const extraType = payload.extra_type || 'none';
  const runsBatsman = Number(payload.runs_batsman || 0);
  const extras = extraType === 'none' ? 0 : Number(payload.extras ?? (extraType === 'wide' || extraType === 'noball' ? 1 : 0));
  const isLegal = extraType !== 'wide' && extraType !== 'noball';
  const isWicket = Boolean(payload.is_wicket);
  const wicketType = isWicket ? (payload.wicket_type || 'caught') : 'none';
  const dismissedId = isWicket ? Number(payload.dismissed_player_id || batsmanId) : null;
  const fielderId = payload.fielder_id ? Number(payload.fielder_id) : null;
  const isFour = runsBatsman === 4 ? 1 : 0;
  const isSix = runsBatsman === 6 ? 1 : 0;

  const newLegalBalls = Number(innings.legal_balls) + (isLegal ? 1 : 0);
  const overNumber = Math.floor(Number(innings.legal_balls) / 6) + 1;
  const ballNumber = (Number(innings.legal_balls) % 6) + (isLegal ? 1 : 0);
  const overLabel = `${Math.floor((isLegal ? newLegalBalls - 1 : Number(innings.legal_balls)) / 6)}.${ballNumber || 1}`;

  const totalRunsAfter = Number(innings.total_runs) + runsBatsman + extras;
  const totalWicketsAfter = Math.min(10, Number(innings.total_wickets) + (isWicket ? 1 : 0));
  const newOversDecimal = ballsToOversDecimal(newLegalBalls);

  const batsman = await db.get(`SELECT * FROM players WHERE id = ?`, [batsmanId]);
  const bowler = await db.get(`SELECT * FROM players WHERE id = ?`, [bowlerId]);
  const dismissedPlayer = dismissedId ? await db.get(`SELECT * FROM players WHERE id = ?`, [dismissedId]) : null;

  let ballEventId = 0;

  await db.transaction(async (tx) => {
    // 1. Insert ball event
    const ballRes = await tx.run(
      `INSERT INTO ball_events (
        match_id, innings_id, over_number, ball_number, batsman_id, non_striker_id, bowler_id,
        runs_batsman, extras, extra_type, is_four, is_six, is_wicket, wicket_type,
        dismissed_player_id, fielder_id, total_runs_after, total_wickets_after
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        matchId, innings.id, overNumber, ballNumber, batsmanId, nonStrikerId, bowlerId,
        runsBatsman, extras, extraType, isFour, isSix, isWicket ? 1 : 0, wicketType,
        dismissedId, fielderId, totalRunsAfter, totalWicketsAfter
      ]
    );
    ballEventId = ballRes.insertId;

    // 2. Update innings totals
    await tx.run(
      `UPDATE innings SET
        total_runs = ?,
        total_wickets = ?,
        legal_balls = ?,
        overs_decimal = ?,
        extras_wides = extras_wides + ?,
        extras_noballs = extras_noballs + ?,
        extras_byes = extras_byes + ?,
        extras_legbyes = extras_legbyes + ?
       WHERE id = ?`,
      [
        totalRunsAfter,
        totalWicketsAfter,
        newLegalBalls,
        newOversDecimal,
        extraType === 'wide' ? extras : 0,
        extraType === 'noball' ? extras : 0,
        extraType === 'bye' ? extras : 0,
        extraType === 'legbye' ? extras : 0,
        innings.id
      ]
    );

    // 3. Upsert batting performance for striker (and ensure non-striker row exists)
    const ensureBatter = async (pid) => {
      if (!pid) return null;
      let row = await tx.get(`SELECT * FROM batting_performances WHERE innings_id = ? AND player_id = ?`, [innings.id, pid]);
      if (!row) {
        const countRow = await tx.get(`SELECT COUNT(*) AS cnt FROM batting_performances WHERE innings_id = ?`, [innings.id]);
        await tx.run(
          `INSERT INTO batting_performances (match_id, innings_id, player_id, batting_order, is_on_strike) VALUES (?, ?, ?, ?, ?)`,
          [matchId, innings.id, pid, Number(countRow?.cnt || 0) + 1, pid === batsmanId ? 1 : 0]
        );
        row = await tx.get(`SELECT * FROM batting_performances WHERE innings_id = ? AND player_id = ?`, [innings.id, pid]);
      }
      return row;
    };

    const batRow = await ensureBatter(batsmanId);
    await ensureBatter(nonStrikerId);

    const batBallsDelta = extraType === 'wide' ? 0 : 1;
    const newBatRuns = Number(batRow.runs) + runsBatsman;
    const newBatBalls = Number(batRow.balls_faced) + batBallsDelta;
    const newBatSR = newBatBalls > 0 ? round2((newBatRuns * 100) / newBatBalls) : 0;

    await tx.run(
      `UPDATE batting_performances SET
        runs = ?, balls_faced = ?, fours = fours + ?, sixes = sixes + ?, strike_rate = ?, is_on_strike = 1
       WHERE id = ?`,
      [newBatRuns, newBatBalls, isFour, isSix, newBatSR, batRow.id]
    );
    if (nonStrikerId) {
      await tx.run(`UPDATE batting_performances SET is_on_strike = 0 WHERE innings_id = ? AND player_id = ?`, [innings.id, nonStrikerId]);
    }

    if (isWicket && dismissedId) {
      const dismissalDesc = wicketType === 'bowled'
        ? `b ${bowler?.name || 'Bowler'}`
        : wicketType === 'lbw'
          ? `lbw b ${bowler?.name || 'Bowler'}`
          : wicketType === 'runout'
            ? 'run out'
            : `${wicketType} b ${bowler?.name || 'Bowler'}`;
      await tx.run(
        `UPDATE batting_performances SET is_out = 1, dismissal_text = ?, is_on_strike = 0 WHERE innings_id = ? AND player_id = ?`,
        [dismissalDesc, innings.id, dismissedId]
      );
    }

    // 4. Upsert bowling performance
    let bowlRow = await tx.get(`SELECT * FROM bowling_performances WHERE innings_id = ? AND player_id = ?`, [innings.id, bowlerId]);
    if (!bowlRow) {
      await tx.run(
        `INSERT INTO bowling_performances (match_id, innings_id, player_id) VALUES (?, ?, ?)`,
        [matchId, innings.id, bowlerId]
      );
      bowlRow = await tx.get(`SELECT * FROM bowling_performances WHERE innings_id = ? AND player_id = ?`, [innings.id, bowlerId]);
    }
    const bowlRunsDelta = runsBatsman + (extraType === 'wide' || extraType === 'noball' ? extras : 0);
    const bowlBallsNew = Number(bowlRow.legal_balls) + (isLegal ? 1 : 0);
    const bowlOversNew = ballsToOversDecimal(bowlBallsNew);
    const bowlRunsNew = Number(bowlRow.runs_conceded) + bowlRunsDelta;
    const bowlEconNew = bowlBallsNew > 0 ? round2((bowlRunsNew * 6) / bowlBallsNew) : 0;
    const bowlWicketDelta = isWicket && wicketType !== 'runout' ? 1 : 0;

    await tx.run(
      `UPDATE bowling_performances SET
        legal_balls = ?, overs_decimal = ?, runs_conceded = ?, wickets = wickets + ?, economy_rate = ?,
        wides = wides + ?, noballs = noballs + ?
       WHERE id = ?`,
      [
        bowlBallsNew,
        bowlOversNew,
        bowlRunsNew,
        bowlWicketDelta,
        bowlEconNew,
        extraType === 'wide' ? 1 : 0,
        extraType === 'noball' ? 1 : 0,
        bowlRow.id
      ]
    );

    // 5. Update active partnership
    if (nonStrikerId) {
      let activePart = await tx.get(
        `SELECT * FROM partnerships WHERE innings_id = ? AND is_active = 1 ORDER BY id DESC LIMIT 1`,
        [innings.id]
      );
      if (!activePart) {
        await tx.run(
          `INSERT INTO partnerships (match_id, innings_id, wicket_number, batsman1_id, batsman2_id, is_active)
           VALUES (?, ?, ?, ?, ?, 1)`,
          [matchId, innings.id, totalWicketsAfter + (isWicket ? 0 : 1), batsmanId, nonStrikerId]
        );
        activePart = await tx.get(`SELECT * FROM partnerships WHERE innings_id = ? AND is_active = 1 ORDER BY id DESC LIMIT 1`, [innings.id]);
      }

      const partRuns = Number(activePart.runs) + runsBatsman + extras;
      const partBalls = Number(activePart.balls) + (extraType === 'wide' ? 0 : 1);
      const b1Delta = activePart.batsman1_id === batsmanId ? runsBatsman : 0;
      const b2Delta = activePart.batsman2_id === batsmanId ? runsBatsman : 0;

      await tx.run(
        `UPDATE partnerships SET
          runs = ?, balls = ?, batsman1_runs = batsman1_runs + ?, batsman2_runs = batsman2_runs + ?,
          is_active = ?
         WHERE id = ?`,
        [partRuns, partBalls, b1Delta, b2Delta, isWicket ? 0 : 1, activePart.id]
      );
    }

    // 6. Insert commentary
    const autoText = payload.commentary_text?.trim() || buildAutoCommentary(
      bowler?.name || 'Bowler',
      batsman?.name || 'Batsman',
      runsBatsman,
      extras,
      extraType,
      isWicket,
      wicketType,
      dismissedPlayer?.name
    );
    const eventType = isWicket ? 'wicket' : isSix ? 'six' : isFour ? 'four' : 'normal';
    await tx.run(
      `INSERT INTO commentary (match_id, innings_id, ball_event_id, over_label, commentary_text, event_type)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [matchId, innings.id, ballEventId, overLabel, autoText, eventType]
    );

    // 7. Check automatic innings completion or match finish
    const maxBalls = Number(match.overs_limit || 20) * 6;
    const chaseWon = innings.target_runs && totalRunsAfter >= Number(innings.target_runs);
    const inningsDone = chaseWon || totalWicketsAfter >= 10 || (match.format !== 'Test' && newLegalBalls >= maxBalls);

    if (inningsDone) {
      await tx.run(`UPDATE innings SET is_completed = 1 WHERE id = ?`, [innings.id]);
      if (chaseWon) {
        const winTeam = await tx.get(`SELECT * FROM teams WHERE id = ?`, [innings.batting_team_id]);
        const wicketsLeft = 10 - totalWicketsAfter;
        const summary = `${winTeam?.name || 'Batting team'} won by ${wicketsLeft} wicket(s)`;
        await tx.run(
          `UPDATE matches SET status = 'completed', winner_id = ?, result_summary = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          [innings.batting_team_id, summary, matchId]
        );
      } else if (innings.innings_number === 1 && match.format !== 'Test') {
        await tx.run(
          `INSERT INTO innings (match_id, innings_number, batting_team_id, bowling_team_id, target_runs)
           VALUES (?, 2, ?, ?, ?)`,
          [matchId, innings.bowling_team_id, innings.batting_team_id, totalRunsAfter + 1]
        );
      } else if (innings.innings_number >= 2 && innings.target_runs) {
        const diff = Number(innings.target_runs) - 1 - totalRunsAfter;
        if (diff > 0) {
          const winTeam = await tx.get(`SELECT * FROM teams WHERE id = ?`, [innings.bowling_team_id]);
          await tx.run(
            `UPDATE matches SET status = 'completed', winner_id = ?, result_summary = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [innings.bowling_team_id, `${winTeam?.name || 'Bowling team'} won by ${diff} run(s)`, matchId]
          );
        } else {
          await tx.run(
            `UPDATE matches SET status = 'completed', winner_id = NULL, result_summary = 'Match Tied', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [matchId]
          );
        }
      }
    }
  });

  const analytics = await recalculateMatchAnalytics(matchId);
  const fullDetails = await getFullMatchDetails(matchId);

  if (io) {
    const room = `match_${matchId}`;
    io.to(room).emit('score_update', fullDetails);
    io.emit('matches_updated', { matchId: Number(matchId) });
    if (fullDetails.commentary?.[0]) {
      io.to(room).emit('new_commentary', fullDetails.commentary[0]);
    }
    if (isWicket) {
      io.to(room).emit('wicket_update', {
        matchId: Number(matchId),
        dismissedPlayer: dismissedPlayer?.name,
        totalRuns: totalRunsAfter,
        totalWickets: totalWicketsAfter
      });
    }
    if (fullDetails.match.status === 'completed') {
      io.to(room).emit('match_status_update', {
        matchId: Number(matchId),
        status: 'completed',
        result_summary: fullDetails.match.result_summary
      });
    }
    io.to(room).emit('analytics_update', analytics);
  }

  return { fullDetails, analytics };
}

function buildAutoCommentary(bowler, batsman, runs, extras, extraType, isWicket, wicketType, dismissedName) {
  if (isWicket) {
    return `OUT! ${bowler} strikes! ${dismissedName || batsman} is ${wicketType}. Big breakthrough!`;
  }
  if (extraType === 'wide') {
    return `${bowler} drifts down the leg side, called wide (${extras} extra${extras > 1 ? 's' : ''}).`;
  }
  if (extraType === 'noball') {
    return `No ball by ${bowler}! ${batsman} picks up ${runs} run(s) plus the extra.`;
  }
  if (runs === 6) {
    return `SIX! ${batsman} launches ${bowler} high and handsome over the boundary rope!`;
  }
  if (runs === 4) {
    return `FOUR! Crisp timing from ${batsman} off ${bowler}, races away to the fence.`;
  }
  if (runs === 0) {
    return `${bowler} to ${batsman}, solid defense, no run.`;
  }
  return `${bowler} to ${batsman}, ${runs} run${runs > 1 ? 's' : ''} taken cleanly.`;
}

/**
 * Cancels/abandons a match mid-way (or before start) and persists cancellation reason in backend
 */
async function cancelMatch(matchId, reason = 'Cancelled due to weather / administrative decision', io = null) {
  const match = await db.get(`SELECT * FROM matches WHERE id = ?`, [matchId]);
  if (!match) {
    const err = new Error('Match not found');
    err.statusCode = 404;
    throw err;
  }

  const cleanReason = (reason || 'Match cancelled by administrator').trim();
  const resultSummary = `Match Cancelled — ${cleanReason}`;
  const nowIso = new Date().toISOString();

  await db.transaction(async (tx) => {
    await tx.run(
      `UPDATE matches SET
        status = 'cancelled',
        winner_id = NULL,
        cancel_reason = ?,
        cancelled_at = ?,
        result_summary = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [cleanReason, nowIso, resultSummary, matchId]
    );

    await tx.run(`UPDATE streams SET status = 'offline', fallback_message = ? WHERE match_id = ?`, [
      `Stream stopped: ${resultSummary}`,
      matchId
    ]);

    const latestInn = await tx.get(`SELECT id, overs_decimal FROM innings WHERE match_id = ? ORDER BY innings_number DESC LIMIT 1`, [matchId]);
    await tx.run(
      `INSERT INTO commentary (match_id, innings_id, over_label, commentary_text, event_type)
       VALUES (?, ?, ?, ?, 'cancelled')`,
      [
        matchId,
        latestInn ? latestInn.id : null,
        latestInn ? String(latestInn.overs_decimal) : '0.0',
        `MATCH CANCELLED: ${cleanReason}. All data recorded so far has been preserved.`
      ]
    );
  });

  const analytics = await recalculateMatchAnalytics(matchId);
  const fullDetails = await getFullMatchDetails(matchId);

  if (io) {
    const room = `match_${matchId}`;
    io.to(room).emit('match_status_update', {
      matchId: Number(matchId),
      status: 'cancelled',
      cancel_reason: cleanReason,
      result_summary: resultSummary
    });
    io.to(room).emit('score_update', fullDetails);
    io.to(room).emit('analytics_update', analytics);
    io.emit('matches_updated', { matchId: Number(matchId), status: 'cancelled' });
  }

  return fullDetails;
}

/**
 * Deletes a match and all dependent records in a transaction
 */
async function deleteMatch(matchId, io = null) {
  const existing = await db.get(`SELECT id, title FROM matches WHERE id = ?`, [matchId]);
  if (!existing) {
    const err = new Error('Match not found');
    err.statusCode = 404;
    throw err;
  }

  await db.transaction(async (tx) => {
    await tx.run(`DELETE FROM commentary WHERE match_id = ?`, [matchId]);
    await tx.run(`DELETE FROM ball_events WHERE match_id = ?`, [matchId]);
    await tx.run(`DELETE FROM batting_performances WHERE match_id = ?`, [matchId]);
    await tx.run(`DELETE FROM bowling_performances WHERE match_id = ?`, [matchId]);
    await tx.run(`DELETE FROM partnerships WHERE match_id = ?`, [matchId]);
    await tx.run(`DELETE FROM match_momentum WHERE match_id = ?`, [matchId]);
    await tx.run(`DELETE FROM match_predictions WHERE match_id = ?`, [matchId]);
    await tx.run(`DELETE FROM streams WHERE match_id = ?`, [matchId]);
    await tx.run(`DELETE FROM match_squads WHERE match_id = ?`, [matchId]);
    await tx.run(`DELETE FROM innings WHERE match_id = ?`, [matchId]);
    await tx.run(`DELETE FROM matches WHERE id = ?`, [matchId]);
  });

  if (io) {
    io.to(`match_${matchId}`).emit('match_status_update', { matchId: Number(matchId), status: 'deleted' });
    io.emit('matches_updated', { matchId: Number(matchId), deleted: true });
  }

  return { deleted: true, id: Number(matchId), title: existing.title };
}

module.exports = {
  getMatchesList,
  getFullMatchDetails,
  ensureMatchInnings,
  recordBallEvent,
  cancelMatch,
  deleteMatch
};
