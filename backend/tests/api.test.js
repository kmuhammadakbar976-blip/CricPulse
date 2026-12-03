const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

async function runTests() {
  const tmpDb = path.join(os.tmpdir(), `cricpulse-test-${Date.now()}.db`);
  process.env.DB_CLIENT = 'sqlite';
  process.env.SQLITE_PATH = tmpDb;

  const { startServer } = require('../server');
  const instance = await startServer(0);
  const baseUrl = `http://127.0.0.1:${instance.port}`;

  try {
    // 1. Health & Seed check
    const healthRes = await fetch(`${baseUrl}/api/meta/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);

    // 2. Fetch matches & verify seeded live + cancelled matches
    const matchesRes = await fetch(`${baseUrl}/api/matches`);
    assert.equal(matchesRes.status, 200);
    const matches = await matchesRes.json();
    assert.ok(matches.length >= 5, 'Should have seeded matches');
    assert.ok(matches.some((m) => m.status === 'live'));
    assert.ok(matches.some((m) => m.status === 'cancelled'));

    // 3. Create a new live match, record balls, verify scorecard & analytics, then CANCEL mid-match
    const teamsRes = await fetch(`${baseUrl}/api/teams`);
    const teams = await teamsRes.json();
    assert.ok(teams.length >= 2);

    const createRes = await fetch(`${baseUrl}/api/matches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        team1_id: teams[0].id,
        team2_id: teams[1].id,
        title: 'Test Match for Mid-Match Cancel',
        format: 'T20',
        overs_limit: 20,
        status: 'live'
      })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const matchId = created.match.id;

    // Pick players from squads
    const t1Players = created.squads.filter((s) => s.team_id === teams[0].id);
    const t2Players = created.squads.filter((s) => s.team_id === teams[1].id);
    assert.ok(t1Players.length >= 2 && t2Players.length >= 1);

    // Record a 6-run ball event
    const ballRes = await fetch(`${baseUrl}/api/matches/${matchId}/balls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batsman_id: t1Players[0].player_id,
        non_striker_id: t1Players[1].player_id,
        bowler_id: t2Players[0].player_id,
        runs_batsman: 6
      })
    });
    assert.equal(ballRes.status, 201);
    const ballData = await ballRes.json();
    assert.equal(ballData.fullDetails.innings[0].total_runs, 6);
    assert.ok(ballData.analytics.insights.length > 0);

    // Cancel the match mid-innings
    const cancelRes = await fetch(`${baseUrl}/api/matches/${matchId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Floodlight failure mid-match' })
    });
    assert.equal(cancelRes.status, 200);
    const cancelled = await cancelRes.json();
    assert.equal(cancelled.match.status, 'cancelled');
    assert.equal(cancelled.match.cancel_reason, 'Floodlight failure mid-match');
    assert.equal(cancelled.innings[0].total_runs, 6);

    // Verify ball entry is blocked after cancellation
    const blockedBallRes = await fetch(`${baseUrl}/api/matches/${matchId}/balls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batsman_id: t1Players[0].player_id,
        bowler_id: t2Players[0].player_id,
        runs_batsman: 1
      })
    });
    assert.equal(blockedBallRes.status, 400);

    // 4. Delete match and verify persistence
    const delRes = await fetch(`${baseUrl}/api/matches/${matchId}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
    const afterDelRes = await fetch(`${baseUrl}/api/matches/${matchId}`);
    assert.equal(afterDelRes.status, 404);

    // 5. Player Comparison & News endpoints
    const pRes = await fetch(`${baseUrl}/api/players`);
    const players = await pRes.json();
    const cmpRes = await fetch(`${baseUrl}/api/players/compare?p1=${players[0].id}&p2=${players[1].id}&format=T20`);
    assert.equal(cmpRes.status, 200);

    const newsRes = await fetch(`${baseUrl}/api/news`);
    const news = await newsRes.json();
    assert.ok(news.length >= 5);

    console.log('ALL BACKEND TESTS PASSED SUCCESSFULLY');
  } finally {
    await instance.stop();
    if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
    const wal = `${tmpDb}-wal`;
    const shm = `${tmpDb}-shm`;
    if (fs.existsSync(wal)) fs.unlinkSync(wal);
    if (fs.existsSync(shm)) fs.unlinkSync(shm);
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
