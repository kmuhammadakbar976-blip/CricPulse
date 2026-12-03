const db = require('../db');
const { recalculateMatchAnalytics } = require('../services/analyticsEngine');

async function seedIfEmpty(force = false) {
  const existingTeams = await db.get(`SELECT COUNT(*) AS cnt FROM teams`);
  if (!force && existingTeams && Number(existingTeams.cnt) > 0) {
    return { seeded: false, message: 'Database already contains data.' };
  }

  if (force) {
    const tables = [
      'commentary', 'ball_events', 'batting_performances', 'bowling_performances',
      'partnerships', 'match_momentum', 'match_predictions', 'streams', 'match_squads',
      'innings', 'articles', 'article_categories', 'player_statistics', 'matches',
      'players', 'venues', 'tournaments', 'teams'
    ];
    for (const t of tables) {
      await db.run(`DELETE FROM ${t}`);
    }
  }

  // 1. Teams
  const teamsData = [
    ['Pakistan', 'PAK', 'Pakistan', '#0b6e4f', 5, 3, 4, 'Gary Kirsten', 'Mohammad Rizwan', 'Two-time ICC world champions known for pace attacks and flair.'],
    ['India', 'IND', 'India', '#1d4ed8', 1, 1, 1, 'Gautam Gambhir', 'Rohit Sharma', 'Powerhouse batting lineup and world-class spin & pace depth.'],
    ['Australia', 'AUS', 'Australia', '#ca8a04', 2, 2, 2, 'Andrew McDonald', 'Pat Cummins', 'Record ODI World Cup winners with relentless big-match temperament.'],
    ['England', 'ENG', 'England', '#dc2626', 3, 5, 3, 'Brendon McCullum', 'Jos Buttler', 'Aggressive white-ball pioneers and fearless Test cricket innovators.'],
    ['New Zealand', 'NZ', 'New Zealand', '#1f2937', 4, 4, 5, 'Gary Stead', 'Mitchell Santner', 'Consistent ICC tournament contenders famed for tactical discipline.'],
    ['South Africa', 'SA', 'South Africa', '#15803d', 6, 6, 6, 'Rob Walter', 'Temba Bavuma', 'Explosive stroke-makers backed by express fast bowling.']
  ];

  const teamIds = {};
  for (const row of teamsData) {
    const res = await db.run(
      `INSERT INTO teams (name, short_name, country, primary_color, ranking_test, ranking_odi, ranking_t20, coach, captain_name, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      row
    );
    teamIds[row[1]] = res.insertId;
  }

  // 2. Venues
  const venuesData = [
    ['Gaddafi Stadium', 'Lahore', 'Pakistan', 27000, 'Batting Friendly'],
    ['Melbourne Cricket Ground', 'Melbourne', 'Australia', 100024, 'Balanced Pace & Bounce'],
    ['Wankhede Stadium', 'Mumbai', 'India', 33108, 'True Bounce'],
    ["Lord's Cricket Ground", 'London', 'England', 31100, 'Seam Movement'],
    ['Basin Reserve', 'Wellington', 'New Zealand', 11600, 'Windy & Pace'],
    ['Newlands Cricket Ground', 'Cape Town', 'South Africa', 25000, 'Fast & Sporting']
  ];
  const venueIds = [];
  for (const v of venuesData) {
    const res = await db.run(
      `INSERT INTO venues (name, city, country, capacity, pitch_type) VALUES (?, ?, ?, ?, ?)`,
      v
    );
    venueIds.push(res.insertId);
  }

  // 3. Tournaments
  const tournData = [
    ['CricPulse Champions Cup 2026', 'CPCC 2026', 'T20', '2026', '2026-11-15', '2026-12-20'],
    ['Freedom Trophy ODI Series', 'Freedom ODI', 'ODI', '2026', '2026-11-20', '2026-12-10'],
    ['World Test Championship Clash', 'WTC 2026', 'Test', '2026', '2026-12-01', '2026-12-30']
  ];
  const tournIds = [];
  for (const tr of tournData) {
    const res = await db.run(
      `INSERT INTO tournaments (name, short_name, format, season, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?)`,
      tr
    );
    tournIds.push(res.insertId);
  }

  // 4. Players + Career Statistics
  const playersSeed = [
    // PAK
    { team: 'PAK', name: 'Babar Azam', short: 'Babar', role: 'Batsman', bat: 'Right-handed', bowl: 'Right-arm offbreak', jersey: 56, stats: { T20: [126, 4192, 122, 41.1, 129.4, 3, 36, 0, '0/0', 0, 0], ODI: [120, 5809, 158, 56.9, 88.9, 19, 32, 0, '0/0', 0, 0], Test: [55, 4052, 196, 44.5, 54.8, 9, 26, 2, '1/10', 31.0, 3.2] } },
    { team: 'PAK', name: 'Mohammad Rizwan', short: 'Rizwan', role: 'Wicket-Keeper', bat: 'Right-handed', bowl: 'None', jersey: 16, stats: { T20: [104, 3360, 104, 48.0, 126.8, 1, 29, 0, '0/0', 0, 0], ODI: [78, 2245, 131, 41.5, 89.2, 4, 14, 0, '0/0', 0, 0], Test: [35, 2010, 171, 41.8, 52.3, 3, 10, 0, '0/0', 0, 0] } },
    { team: 'PAK', name: 'Fakhar Zaman', short: 'Fakhar', role: 'Batsman', bat: 'Left-handed', bowl: 'Slow left-arm', jersey: 39, stats: { T20: [92, 1848, 91, 23.1, 133.5, 0, 11, 0, '0/0', 0, 0], ODI: [84, 3550, 210, 46.7, 93.8, 11, 16, 1, '1/19', 45.0, 5.1], Test: [3, 192, 94, 32.0, 57.1, 0, 2, 0, '0/0', 0, 0] } },
    { team: 'PAK', name: 'Saim Ayub', short: 'Saim', role: 'All-Rounder', bat: 'Left-handed', bowl: 'Right-arm offbreak', jersey: 63, stats: { T20: [28, 690, 98, 26.5, 142.8, 0, 4, 4, '1/12', 24.5, 6.8], ODI: [12, 540, 113, 49.0, 104.2, 3, 2, 5, '2/29', 26.2, 4.9], Test: [8, 420, 77, 30.0, 62.5, 0, 3, 4, '2/33', 32.0, 3.6] } },
    { team: 'PAK', name: 'Shaheen Shah Afridi', short: 'Shaheen', role: 'Bowler', bat: 'Left-handed', bowl: 'Left-arm fast', jersey: 10, stats: { T20: [73, 215, 22, 11.9, 118.1, 0, 0, 98, '4/22', 20.6, 7.6], ODI: [58, 260, 25, 14.4, 92.3, 0, 0, 116, '6/35', 23.4, 5.4], Test: [31, 285, 29, 9.5, 65.1, 0, 0, 118, '6/51', 26.8, 3.1] } },
    { team: 'PAK', name: 'Naseem Shah', short: 'Naseem', role: 'Bowler', bat: 'Right-handed', bowl: 'Right-arm fast', jersey: 71, stats: { T20: [28, 75, 16, 12.5, 110.2, 0, 0, 26, '3/21', 27.4, 7.8], ODI: [21, 130, 18, 16.2, 85.4, 0, 0, 41, '5/33', 19.2, 4.8], Test: [20, 195, 33, 10.8, 54.0, 0, 0, 58, '5/31', 30.1, 3.3] } },

    // IND
    { team: 'IND', name: 'Virat Kohli', short: 'Kohli', role: 'Batsman', bat: 'Right-handed', bowl: 'Right-arm medium', jersey: 18, stats: { T20: [125, 4188, 122, 48.7, 137.0, 1, 38, 4, '1/13', 51.0, 8.0], ODI: [295, 13906, 183, 58.1, 93.5, 50, 72, 5, '1/13', 136.0, 6.2], Test: [120, 9145, 254, 48.1, 55.6, 30, 31, 0, '0/0', 0, 0] } },
    { team: 'IND', name: 'Rohit Sharma', short: 'Rohit', role: 'Batsman', bat: 'Right-handed', bowl: 'Right-arm offbreak', jersey: 45, stats: { T20: [159, 4231, 121, 32.0, 140.9, 5, 32, 1, '1/22', 113.0, 9.9], ODI: [265, 10866, 264, 49.1, 92.4, 31, 57, 9, '2/27', 58.3, 5.2], Test: [65, 4270, 212, 42.3, 57.2, 12, 18, 2, '1/26', 112.0, 3.5] } },
    { team: 'IND', name: 'Shubman Gill', short: 'Gill', role: 'Batsman', bat: 'Right-handed', bowl: 'Right-arm offbreak', jersey: 77, stats: { T20: [24, 610, 126, 30.5, 141.5, 1, 3, 0, '0/0', 0, 0], ODI: [48, 2410, 208, 58.8, 101.2, 6, 14, 0, '0/0', 0, 0], Test: [30, 1890, 128, 37.8, 60.4, 5, 7, 0, '0/0', 0, 0] } },
    { team: 'IND', name: 'Hardik Pandya', short: 'Pandya', role: 'All-Rounder', bat: 'Right-handed', bowl: 'Right-arm fast-medium', jersey: 33, stats: { T20: [108, 1680, 71, 27.5, 146.9, 0, 4, 89, '4/16', 26.1, 8.1], ODI: [88, 1795, 92, 34.5, 110.8, 0, 11, 86, '4/24', 35.4, 5.6], Test: [11, 532, 108, 31.3, 73.8, 1, 4, 17, '5/28', 31.0, 3.4] } },
    { team: 'IND', name: 'Jasprit Bumrah', short: 'Bumrah', role: 'Bowler', bat: 'Right-handed', bowl: 'Right-arm fast', jersey: 93, stats: { T20: [70, 18, 7, 3.0, 62.0, 0, 0, 89, '3/7', 17.7, 6.2], ODI: [89, 91, 16, 7.6, 68.4, 0, 0, 149, '6/19', 23.5, 4.6], Test: [42, 310, 34, 7.2, 48.0, 0, 0, 195, '6/27', 19.6, 2.7] } },
    { team: 'IND', name: 'Kuldeep Yadav', short: 'Kuldeep', role: 'Bowler', bat: 'Left-handed', bowl: 'Left-arm wrist-spin', jersey: 23, stats: { T20: [40, 46, 23, 11.5, 92.0, 0, 0, 69, '5/17', 14.1, 6.7], ODI: [106, 210, 19, 10.5, 62.1, 0, 0, 172, '6/25', 26.0, 4.9], Test: [13, 199, 40, 13.3, 41.2, 0, 0, 56, '5/40', 22.1, 3.5] } },

    // AUS
    { team: 'AUS', name: 'Travis Head', short: 'Head', role: 'Batsman', bat: 'Left-handed', bowl: 'Right-arm offbreak', jersey: 62, stats: { T20: [40, 1080, 91, 32.7, 159.8, 0, 5, 2, '1/16', 38.0, 8.2], ODI: [70, 2650, 154, 44.2, 105.1, 6, 16, 25, '2/28', 46.2, 5.6], Test: [52, 3580, 175, 42.6, 65.8, 8, 17, 14, '4/10', 31.2, 3.4] } },
    { team: 'AUS', name: 'Mitchell Marsh', short: 'Marsh', role: 'All-Rounder', bat: 'Right-handed', bowl: 'Right-arm medium-fast', jersey: 8, stats: { T20: [64, 1590, 92, 33.1, 136.5, 0, 9, 17, '3/24', 28.4, 7.9], ODI: [92, 2790, 177, 36.7, 95.4, 3, 19, 56, '5/33', 36.1, 5.5], Test: [44, 2050, 181, 30.1, 56.4, 3, 9, 48, '5/46', 40.5, 3.6] } },
    { team: 'AUS', name: 'Glenn Maxwell', short: 'Maxwell', role: 'All-Rounder', bat: 'Right-handed', bowl: 'Right-arm offbreak', jersey: 32, stats: { T20: [115, 2660, 145, 29.8, 154.9, 5, 11, 44, '3/40', 29.5, 7.6], ODI: [142, 3950, 201, 33.8, 126.7, 4, 23, 74, '4/40', 46.8, 5.5], Test: [7, 339, 104, 26.0, 59.3, 1, 0, 8, '4/127', 42.6, 3.4] } },
    { team: 'AUS', name: 'Josh Inglis', short: 'Inglis', role: 'Wicket-Keeper', bat: 'Right-handed', bowl: 'None', jersey: 48, stats: { T20: [28, 710, 110, 32.2, 156.4, 2, 2, 0, '0/0', 0, 0], ODI: [25, 620, 72, 29.5, 108.4, 0, 4, 0, '0/0', 0, 0], Test: [2, 115, 102, 57.5, 95.0, 1, 0, 0, '0/0', 0, 0] } },
    { team: 'AUS', name: 'Pat Cummins', short: 'Cummins', role: 'Bowler', bat: 'Right-handed', bowl: 'Right-arm fast', jersey: 30, stats: { T20: [57, 158, 28, 11.3, 119.7, 0, 0, 66, '3/15', 24.8, 7.5], ODI: [90, 520, 37, 15.3, 84.1, 0, 0, 143, '5/70', 28.4, 5.2], Test: [65, 1380, 64, 16.8, 49.5, 0, 3, 285, '6/23', 22.5, 2.9] } },
    { team: 'AUS', name: 'Mitchell Starc', short: 'Starc', role: 'Bowler', bat: 'Left-handed', bowl: 'Left-arm fast', jersey: 56, stats: { T20: [65, 96, 14, 9.6, 98.0, 0, 0, 79, '4/20', 23.8, 7.7], ODI: [125, 580, 52, 12.6, 86.2, 0, 1, 241, '6/28', 22.9, 5.2], Test: [92, 2180, 99, 20.6, 56.1, 0, 11, 372, '6/48', 27.6, 3.4] } },

    // ENG
    { team: 'ENG', name: 'Jos Buttler', short: 'Buttler', role: 'Wicket-Keeper', bat: 'Right-handed', bowl: 'None', jersey: 63, stats: { T20: [126, 3389, 101, 35.6, 146.5, 1, 25, 0, '0/0', 0, 0], ODI: [182, 5040, 162, 39.6, 117.1, 11, 26, 0, '0/0', 0, 0], Test: [57, 2907, 152, 31.9, 56.4, 2, 18, 0, '0/0', 0, 0] } },
    { team: 'ENG', name: 'Joe Root', short: 'Root', role: 'Batsman', bat: 'Right-handed', bowl: 'Right-arm offbreak', jersey: 66, stats: { T20: [32, 893, 90, 35.7, 126.3, 0, 5, 6, '2/9', 23.1, 7.5], ODI: [171, 6522, 133, 47.6, 86.7, 16, 39, 27, '3/52', 57.3, 5.8], Test: [150, 12850, 262, 51.2, 57.1, 36, 64, 71, '5/8', 44.5, 3.4] } },
    { team: 'ENG', name: 'Harry Brook', short: 'Brook', role: 'Batsman', bat: 'Right-handed', bowl: 'Right-arm medium', jersey: 88, stats: { T20: [42, 790, 81, 28.2, 147.8, 0, 4, 0, '0/0', 0, 0], ODI: [24, 820, 110, 37.2, 104.6, 1, 5, 0, '0/0', 0, 0], Test: [23, 2150, 317, 58.1, 88.2, 8, 9, 1, '1/25', 60.0, 3.8] } },
    { team: 'ENG', name: 'Ben Stokes', short: 'Stokes', role: 'All-Rounder', bat: 'Left-handed', bowl: 'Right-arm fast-medium', jersey: 55, stats: { T20: [43, 585, 52, 21.6, 128.0, 0, 1, 26, '3/26', 32.8, 8.4], ODI: [114, 3463, 182, 41.2, 95.7, 5, 24, 74, '5/61', 42.3, 6.0], Test: [108, 6580, 258, 35.5, 59.6, 13, 35, 207, '6/22', 32.1, 3.3] } },
    { team: 'ENG', name: 'Jofra Archer', short: 'Archer', role: 'Bowler', bat: 'Right-handed', bowl: 'Right-arm fast', jersey: 22, stats: { T20: [31, 48, 18, 12.0, 129.7, 0, 0, 38, '4/33', 23.1, 7.9], ODI: [27, 72, 38, 12.0, 96.0, 0, 0, 48, '6/40', 24.4, 4.9], Test: [13, 155, 30, 8.6, 51.0, 0, 0, 42, '6/45', 31.0, 3.0] } },
    { team: 'ENG', name: 'Adil Rashid', short: 'Rashid', role: 'Bowler', bat: 'Right-handed', bowl: 'Right-arm legbreak', jersey: 95, stats: { T20: [120, 138, 22, 9.2, 105.3, 0, 0, 126, '4/2', 24.1, 7.4], ODI: [142, 875, 69, 15.6, 97.4, 0, 1, 205, '5/27', 32.3, 5.6], Test: [19, 363, 61, 19.1, 56.2, 0, 2, 60, '5/49', 39.8, 3.7] } },

    // NZ
    { team: 'NZ', name: 'Kane Williamson', short: 'Williamson', role: 'Batsman', bat: 'Right-handed', bowl: 'Right-arm offbreak', jersey: 22, stats: { T20: [93, 2575, 95, 33.4, 123.1, 0, 18, 6, '2/16', 27.3, 7.2], ODI: [165, 6810, 148, 48.6, 81.2, 13, 45, 37, '4/22', 35.4, 5.3], Test: [104, 9120, 251, 54.9, 51.8, 33, 36, 30, '4/44', 40.2, 3.1] } },
    { team: 'NZ', name: 'Devon Conway', short: 'Conway', role: 'Wicket-Keeper', bat: 'Left-handed', bowl: 'None', jersey: 88, stats: { T20: [50, 1408, 99, 38.0, 127.6, 0, 10, 0, '0/0', 0, 0], ODI: [32, 1180, 152, 42.1, 88.9, 5, 3, 0, '0/0', 0, 0], Test: [26, 1780, 200, 38.7, 50.4, 4, 10, 0, '0/0', 0, 0] } },
    { team: 'NZ', name: 'Mitchell Santner', short: 'Santner', role: 'All-Rounder', bat: 'Left-handed', bowl: 'Slow left-arm orthodox', jersey: 74, stats: { T20: [106, 725, 77, 17.6, 122.4, 0, 1, 117, '4/11', 21.8, 7.0], ODI: [108, 1380, 67, 27.6, 89.2, 0, 3, 110, '5/50', 36.1, 4.9], Test: [30, 1060, 126, 26.5, 49.0, 1, 4, 68, '7/53', 32.8, 2.8] } },
    { team: 'NZ', name: 'Trent Boult', short: 'Boult', role: 'Bowler', bat: 'Right-handed', bowl: 'Left-arm fast-medium', jersey: 18, stats: { T20: [61, 58, 16, 8.2, 101.7, 0, 0, 83, '4/13', 21.4, 7.6], ODI: [114, 212, 21, 9.2, 74.1, 0, 0, 211, '7/34', 24.3, 4.9], Test: [78, 759, 52, 14.3, 59.8, 0, 1, 317, '6/30', 27.4, 3.0] } },

    // SA
    { team: 'SA', name: 'Aiden Markram', short: 'Markram', role: 'Batsman', bat: 'Right-handed', bowl: 'Right-arm offbreak', jersey: 4, stats: { T20: [52, 1340, 70, 31.9, 144.2, 0, 9, 13, '3/21', 28.4, 7.6], ODI: [72, 2210, 175, 36.8, 96.4, 3, 11, 20, '2/18', 39.2, 5.4], Test: [42, 2740, 152, 36.5, 59.1, 7, 12, 6, '2/28', 46.5, 3.6] } },
    { team: 'SA', name: 'Heinrich Klaasen', short: 'Klaasen', role: 'Wicket-Keeper', bat: 'Right-handed', bowl: 'None', jersey: 45, stats: { T20: [56, 1040, 81, 24.2, 146.9, 0, 5, 0, '0/0', 0, 0], ODI: [56, 1890, 174, 43.9, 117.6, 4, 9, 0, '0/0', 0, 0], Test: [4, 104, 35, 13.0, 48.3, 0, 0, 0, '0/0', 0, 0] } },
    { team: 'SA', name: 'Marco Jansen', short: 'Jansen', role: 'All-Rounder', bat: 'Right-handed', bowl: 'Left-arm fast', jersey: 70, stats: { T20: [16, 142, 54, 17.7, 140.5, 0, 1, 18, '3/24', 25.2, 8.1], ODI: [24, 410, 75, 29.2, 112.4, 0, 2, 38, '5/35', 28.8, 5.9], Test: [16, 460, 84, 24.2, 64.1, 0, 2, 68, '7/13', 21.8, 3.3] } },
    { team: 'SA', name: 'Kagiso Rabada', short: 'Rabada', role: 'Bowler', bat: 'Left-handed', bowl: 'Right-arm fast', jersey: 25, stats: { T20: [65, 138, 22, 12.5, 108.6, 0, 0, 71, '3/18', 27.6, 8.3], ODI: [101, 365, 31, 13.5, 81.1, 0, 0, 158, '6/16', 27.4, 5.0], Test: [67, 945, 47, 12.6, 51.4, 0, 0, 315, '7/112', 21.8, 3.3] } }
  ];

  const playersByTeam = {};
  const playerIdByName = {};
  for (const p of playersSeed) {
    const tId = teamIds[p.team];
    const res = await db.run(
      `INSERT INTO players (team_id, name, short_name, nationality, role, batting_style, bowling_style, jersey_number, bio)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [tId, p.name, p.short, p.team, p.role, p.bat, p.bowl, p.jersey, `${p.name} represents ${p.team} as a specialist ${p.role}.`]
    );
    const pid = res.insertId;
    playerIdByName[p.name] = pid;
    if (!playersByTeam[p.team]) playersByTeam[p.team] = [];
    playersByTeam[p.team].push({ id: pid, ...p });

    for (const [fmt, st] of Object.entries(p.stats)) {
      await db.run(
        `INSERT INTO player_statistics (
          player_id, format, matches_played, innings_batted, runs_scored, highest_score,
          batting_average, strike_rate, centuries, fifties, wickets_taken, best_bowling, bowling_average, economy_rate
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [pid, fmt, st[0], st[0], st[1], st[2], st[3], st[4], st[5], st[6], st[7], st[8], st[9], st[10]]
      );
    }
  }

  // 5. Matches
  // Match 1: LIVE T20 - PAK vs AUS (2nd innings chase underway)
  const m1Res = await db.run(
    `INSERT INTO matches (tournament_id, venue_id, team1_id, team2_id, title, format, overs_limit, status, match_date, toss_winner_id, toss_decision, is_featured)
     VALUES (?, ?, ?, ?, ?, 'T20', 20, 'live', '2026-12-02 19:00:00', ?, 'bat', 1)`,
    [tournIds[0], venueIds[0], teamIds.PAK, teamIds.AUS, 'Pakistan vs Australia - 1st T20I', teamIds.AUS]
  );
  const m1Id = m1Res.insertId;

  // Match 2: LIVE ODI - IND vs ENG (1st innings underway)
  const m2Res = await db.run(
    `INSERT INTO matches (tournament_id, venue_id, team1_id, team2_id, title, format, overs_limit, status, match_date, toss_winner_id, toss_decision, is_featured)
     VALUES (?, ?, ?, ?, ?, 'ODI', 50, 'live', '2026-12-02 14:30:00', ?, 'bat', 1)`,
    [tournIds[1], venueIds[2], teamIds.IND, teamIds.ENG, 'India vs England - 2nd ODI', teamIds.IND]
  );
  const m2Id = m2Res.insertId;

  // Match 3: UPCOMING T20 - NZ vs SA
  const m3Res = await db.run(
    `INSERT INTO matches (tournament_id, venue_id, team1_id, team2_id, title, format, overs_limit, status, match_date, is_featured)
     VALUES (?, ?, ?, ?, ?, 'T20', 20, 'upcoming', '2026-12-04 18:30:00', 1)`,
    [tournIds[0], venueIds[4], teamIds.NZ, teamIds.SA, 'New Zealand vs South Africa - Group A T20I']
  );
  const m3Id = m3Res.insertId;

  // Match 4: COMPLETED ODI - AUS vs IND
  const m4Res = await db.run(
    `INSERT INTO matches (tournament_id, venue_id, team1_id, team2_id, title, format, overs_limit, status, match_date, toss_winner_id, toss_decision, winner_id, result_summary, is_featured)
     VALUES (?, ?, ?, ?, ?, 'ODI', 50, 'completed', '2026-11-29 14:00:00', ?, 'bat', ?, 'India won by 4 wickets (14 balls remaining)', 0)`,
    [tournIds[1], venueIds[1], teamIds.AUS, teamIds.IND, 'Australia vs India - 1st ODI', teamIds.AUS, teamIds.IND]
  );
  const m4Id = m4Res.insertId;

  // Match 5: CANCELLED T20 - PAK vs ENG
  const m5Res = await db.run(
    `INSERT INTO matches (tournament_id, venue_id, team1_id, team2_id, title, format, overs_limit, status, match_date, toss_winner_id, toss_decision, result_summary, cancel_reason, cancelled_at, is_featured)
     VALUES (?, ?, ?, ?, ?, 'T20', 20, 'cancelled', '2026-11-26 19:00:00', ?, 'bowl', 'Match Cancelled — Persistent heavy rain in Lahore', 'Persistent heavy rain in Lahore', '2026-11-26 20:15:00', 0)`,
    [tournIds[0], venueIds[0], teamIds.PAK, teamIds.ENG, 'Pakistan vs England - Warm-up T20I', teamIds.PAK]
  );
  const m5Id = m5Res.insertId;

  // Populate match squads for all matches
  const attachSquads = async (matchId, tCode1, tCode2) => {
    for (const p of (playersByTeam[tCode1] || [])) {
      await db.run(
        `INSERT INTO match_squads (match_id, team_id, player_id, is_playing_xi, is_captain, is_keeper) VALUES (?, ?, ?, 1, ?, ?)`,
        [matchId, teamIds[tCode1], p.id, p.name.includes('Rizwan') || p.name.includes('Rohit') || p.name.includes('Cummins') || p.name.includes('Buttler') || p.name.includes('Santner') || p.name.includes('Markram') ? 1 : 0, p.role === 'Wicket-Keeper' ? 1 : 0]
      );
    }
    for (const p of (playersByTeam[tCode2] || [])) {
      await db.run(
        `INSERT INTO match_squads (match_id, team_id, player_id, is_playing_xi, is_captain, is_keeper) VALUES (?, ?, ?, 1, ?, ?)`,
        [matchId, teamIds[tCode2], p.id, p.name.includes('Rizwan') || p.name.includes('Rohit') || p.name.includes('Cummins') || p.name.includes('Buttler') || p.name.includes('Santner') || p.name.includes('Markram') ? 1 : 0, p.role === 'Wicket-Keeper' ? 1 : 0]
      );
    }
  };
  await attachSquads(m1Id, 'PAK', 'AUS');
  await attachSquads(m2Id, 'IND', 'ENG');
  await attachSquads(m3Id, 'NZ', 'SA');
  await attachSquads(m4Id, 'AUS', 'IND');
  await attachSquads(m5Id, 'PAK', 'ENG');

  // Seed detailed innings & ball-by-ball for Match 1 (PAK vs AUS LIVE)
  // Innings 1: AUS 178/6 (20.0 overs)
  const m1Inn1 = await db.run(
    `INSERT INTO innings (match_id, innings_number, batting_team_id, bowling_team_id, total_runs, total_wickets, legal_balls, overs_decimal, extras_wides, extras_noballs, extras_byes, extras_legbyes, is_completed)
     VALUES (?, 1, ?, ?, 178, 6, 120, 20.0, 5, 1, 0, 2, 1)`,
    [m1Id, teamIds.AUS, teamIds.PAK]
  );
  const m1i1 = m1Inn1.insertId;

  const ausBat1 = [
    [playerIdByName['Travis Head'], 1, 64, 34, 8, 3, 188.24, 1, 'c Rizwan b Shaheen Shah Afridi', 0],
    [playerIdByName['Mitchell Marsh'], 2, 28, 22, 4, 1, 127.27, 1, 'b Naseem Shah', 0],
    [playerIdByName['Josh Inglis'], 3, 35, 24, 3, 2, 145.83, 1, 'lbw b Shaheen Shah Afridi', 0],
    [playerIdByName['Glenn Maxwell'], 4, 31, 19, 2, 3, 163.16, 1, 'c Babar Azam b Naseem Shah', 0],
    [playerIdByName['Pat Cummins'], 5, 12, 11, 1, 0, 109.09, 0, 'not out', 1]
  ];
  for (const b of ausBat1) {
    await db.run(
      `INSERT INTO batting_performances (match_id, innings_id, player_id, batting_order, runs, balls_faced, fours, sixes, strike_rate, is_out, dismissal_text, is_on_strike)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [m1Id, m1i1, ...b]
    );
  }
  await db.run(
    `INSERT INTO bowling_performances (match_id, innings_id, player_id, legal_balls, overs_decimal, maidens, runs_conceded, wickets, economy_rate, wides, noballs)
     VALUES (?, ?, ?, 24, 4.0, 0, 34, 3, 8.50, 2, 0), (?, ?, ?, 24, 4.0, 0, 38, 2, 9.50, 1, 1)`,
    [m1Id, m1i1, playerIdByName['Shaheen Shah Afridi'], m1Id, m1i1, playerIdByName['Naseem Shah']]
  );

  // Innings 2: PAK chasing 179 -> currently 92/2 after 10.0 overs (60 balls)
  const m1Inn2 = await db.run(
    `INSERT INTO innings (match_id, innings_number, batting_team_id, bowling_team_id, total_runs, total_wickets, legal_balls, overs_decimal, extras_wides, extras_noballs, extras_byes, extras_legbyes, target_runs, is_completed)
     VALUES (?, 2, ?, ?, 92, 2, 60, 10.0, 2, 0, 0, 1, 179, 0)`,
    [m1Id, teamIds.PAK, teamIds.AUS]
  );
  const m1i2 = m1Inn2.insertId;

  const pakBat2 = [
    [playerIdByName['Saim Ayub'], 1, 22, 14, 3, 1, 157.14, 1, 'c Inglis b Mitchell Starc', 0],
    [playerIdByName['Babar Azam'], 2, 41, 28, 5, 1, 146.43, 0, 'not out', 1],
    [playerIdByName['Fakhar Zaman'], 3, 11, 9, 1, 0, 122.22, 1, 'b Pat Cummins', 0],
    [playerIdByName['Mohammad Rizwan'], 4, 15, 9, 2, 0, 166.67, 0, 'not out', 0]
  ];
  for (const b of pakBat2) {
    await db.run(
      `INSERT INTO batting_performances (match_id, innings_id, player_id, batting_order, runs, balls_faced, fours, sixes, strike_rate, is_out, dismissal_text, is_on_strike)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [m1Id, m1i2, ...b]
    );
  }
  await db.run(
    `INSERT INTO bowling_performances (match_id, innings_id, player_id, legal_balls, overs_decimal, maidens, runs_conceded, wickets, economy_rate, wides, noballs)
     VALUES (?, ?, ?, 18, 3.0, 0, 29, 1, 9.67, 1, 0),
            (?, ?, ?, 18, 3.0, 0, 24, 1, 8.00, 1, 0),
            (?, ?, ?, 24, 4.0, 0, 38, 0, 9.50, 0, 0)`,
    [
      m1Id, m1i2, playerIdByName['Mitchell Starc'],
      m1Id, m1i2, playerIdByName['Pat Cummins'],
      m1Id, m1i2, playerIdByName['Glenn Maxwell']
    ]
  );

  // Partnerships for Match 1 Innings 2
  await db.run(
    `INSERT INTO partnerships (match_id, innings_id, wicket_number, batsman1_id, batsman2_id, runs, balls, batsman1_runs, batsman2_runs, is_active)
     VALUES (?, ?, 1, ?, ?, 41, 25, 22, 18, 0),
            (?, ?, 2, ?, ?, 24, 18, 12, 11, 0),
            (?, ?, 3, ?, ?, 27, 17, 11, 15, 1)`,
    [
      m1Id, m1i2, playerIdByName['Saim Ayub'], playerIdByName['Babar Azam'],
      m1Id, m1i2, playerIdByName['Babar Azam'], playerIdByName['Fakhar Zaman'],
      m1Id, m1i2, playerIdByName['Babar Azam'], playerIdByName['Mohammad Rizwan']
    ]
  );

  // Seed realistic ball events for Overs 1..10 of Match 1 Innings 2
  const sampleOvers = [
    // over, bowler, batter, nonStriker, runsList
    [1, 'Mitchell Starc', 'Saim Ayub', 'Babar Azam', [{ r: 4 }, { r: 0 }, { r: 1 }, { r: 2 }, { r: 0 }, { r: 4 }]],
    [2, 'Pat Cummins', 'Babar Azam', 'Saim Ayub', [{ r: 1 }, { r: 6 }, { r: 0 }, { r: 1 }, { r: 0 }, { r: 1 }]],
    [3, 'Mitchell Starc', 'Saim Ayub', 'Babar Azam', [{ r: 4 }, { r: 1 }, { r: 0 }, { r: 0, w: true, wt: 'caught', dp: 'Saim Ayub' }, { r: 1 }, { r: 1 }]],
    [4, 'Glenn Maxwell', 'Fakhar Zaman', 'Babar Azam', [{ r: 4 }, { r: 1 }, { r: 1 }, { r: 2 }, { r: 0 }, { r: 1 }]],
    [5, 'Pat Cummins', 'Babar Azam', 'Fakhar Zaman', [{ r: 4 }, { r: 0 }, { r: 1 }, { r: 1 }, { r: 0 }, { r: 0 }]],
    [6, 'Glenn Maxwell', 'Fakhar Zaman', 'Babar Azam', [{ r: 1 }, { r: 6 }, { r: 1 }, { r: 0 }, { r: 4 }, { r: 1 }]],
    [7, 'Pat Cummins', 'Fakhar Zaman', 'Babar Azam', [{ r: 0 }, { r: 0 }, { r: 0, w: true, wt: 'bowled', dp: 'Fakhar Zaman' }, { r: 4 }, { r: 1 }, { r: 0 }]],
    [8, 'Glenn Maxwell', 'Mohammad Rizwan', 'Babar Azam', [{ r: 1 }, { r: 1 }, { r: 4 }, { r: 1 }, { r: 1 }, { r: 2 }]],
    [9, 'Mitchell Starc', 'Babar Azam', 'Mohammad Rizwan', [{ r: 4 }, { r: 1 }, { r: 0 }, { r: 4 }, { r: 1 }, { r: 1 }]],
    [10, 'Glenn Maxwell', 'Mohammad Rizwan', 'Babar Azam', [{ r: 1 }, { r: 1 }, { r: 0 }, { r: 2 }, { r: 1 }, { r: 1 }]]
  ];

  let runningRuns = 0;
  let runningWickets = 0;
  for (const [overNo, bowlerName, batName, nonBatName, balls] of sampleOvers) {
    let ballNo = 0;
    for (const b of balls) {
      ballNo += 1;
      runningRuns += b.r;
      if (b.w) runningWickets += 1;
      const isFour = b.r === 4 ? 1 : 0;
      const isSix = b.r === 6 ? 1 : 0;
      const beRes = await db.run(
        `INSERT INTO ball_events (
          match_id, innings_id, over_number, ball_number, batsman_id, non_striker_id, bowler_id,
          runs_batsman, extras, extra_type, is_four, is_six, is_wicket, wicket_type,
          dismissed_player_id, total_runs_after, total_wickets_after
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'none', ?, ?, ?, ?, ?, ?, ?)`,
        [
          m1Id, m1i2, overNo, ballNo, playerIdByName[batName], playerIdByName[nonBatName], playerIdByName[bowlerName],
          b.r, isFour, isSix, b.w ? 1 : 0, b.w ? b.wt : 'none', b.dp ? playerIdByName[b.dp] : null,
          runningRuns, runningWickets
        ]
      );

      if (b.w || isFour || isSix || ballNo === 6) {
        const commText = b.w
          ? `WICKET! ${bowlerName} gets ${b.dp} (${b.wt})! Crucial moment in the chase.`
          : isSix
            ? `SIX! Towering hit off ${bowlerName} over deep midwicket!`
            : isFour
              ? `FOUR! ${batName} finds the gap cleanly off ${bowlerName}.`
              : `${bowlerName} finishes over ${overNo} cleanly; Pakistan move to ${runningRuns}/${runningWickets}.`;
        await db.run(
          `INSERT INTO commentary (match_id, innings_id, ball_event_id, over_label, commentary_text, event_type)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [m1Id, m1i2, beRes.insertId, `${overNo - 1}.${ballNo}`, commText, b.w ? 'wicket' : isSix ? 'six' : isFour ? 'four' : 'normal']
        );
      }
    }
  }

  // Match 2: LIVE ODI - IND vs ENG (1st innings: IND 142/2 after 24.0 overs)
  const m2Inn1 = await db.run(
    `INSERT INTO innings (match_id, innings_number, batting_team_id, bowling_team_id, total_runs, total_wickets, legal_balls, overs_decimal, extras_wides, extras_noballs, extras_byes, extras_legbyes, is_completed)
     VALUES (?, 1, ?, ?, 142, 2, 144, 24.0, 4, 1, 0, 2, 0)`,
    [m2Id, teamIds.IND, teamIds.ENG]
  );
  const m2i1 = m2Inn1.insertId;
  await db.run(
    `INSERT INTO batting_performances (match_id, innings_id, player_id, batting_order, runs, balls_faced, fours, sixes, strike_rate, is_out, dismissal_text, is_on_strike)
     VALUES (?, ?, ?, 1, 52, 46, 7, 2, 113.04, 1, 'c Buttler b Jofra Archer', 0),
            (?, ?, ?, 2, 34, 41, 4, 0, 82.93, 1, 'lbw b Adil Rashid', 0),
            (?, ?, ?, 3, 44, 45, 5, 1, 97.78, 0, 'not out', 1),
            (?, ?, ?, 4, 5, 12, 0, 0, 41.67, 0, 'not out', 0)`,
    [
      m2Id, m2i1, playerIdByName['Rohit Sharma'],
      m2Id, m2i1, playerIdByName['Shubman Gill'],
      m2Id, m2i1, playerIdByName['Virat Kohli'],
      m2Id, m2i1, playerIdByName['Hardik Pandya']
    ]
  );
  await db.run(
    `INSERT INTO bowling_performances (match_id, innings_id, player_id, legal_balls, overs_decimal, maidens, runs_conceded, wickets, economy_rate, wides, noballs)
     VALUES (?, ?, ?, 36, 6.0, 0, 38, 1, 6.33, 2, 1),
            (?, ?, ?, 48, 8.0, 1, 41, 1, 5.13, 1, 0),
            (?, ?, ?, 60, 10.0, 0, 61, 0, 6.10, 1, 0)`,
    [
      m2Id, m2i1, playerIdByName['Jofra Archer'],
      m2Id, m2i1, playerIdByName['Adil Rashid'],
      m2Id, m2i1, playerIdByName['Ben Stokes']
    ]
  );
  await db.run(
    `INSERT INTO partnerships (match_id, innings_id, wicket_number, batsman1_id, batsman2_id, runs, balls, batsman1_runs, batsman2_runs, is_active)
     VALUES (?, ?, 1, ?, ?, 78, 72, 52, 23, 0),
            (?, ?, 2, ?, ?, 42, 44, 11, 29, 0),
            (?, ?, 3, ?, ?, 22, 28, 15, 5, 1)`,
    [
      m2Id, m2i1, playerIdByName['Rohit Sharma'], playerIdByName['Shubman Gill'],
      m2Id, m2i1, playerIdByName['Shubman Gill'], playerIdByName['Virat Kohli'],
      m2Id, m2i1, playerIdByName['Virat Kohli'], playerIdByName['Hardik Pandya']
    ]
  );
  await db.run(
    `INSERT INTO commentary (match_id, innings_id, over_label, commentary_text, event_type)
     VALUES (?, ?, '23.4', 'FOUR! Virat Kohli leans into a classic cover drive off Ben Stokes.', 'four'),
            (?, ?, '24.0', 'Single to long-on to end over 24. India move steadily to 142/2.', 'normal')`,
    [m2Id, m2i1, m2Id, m2i1]
  );
  for (let ov = 1; ov <= 8; ov++) {
    const runs = [7, 4, 9, 3, 8, 5, 11, 6][ov - 1];
    const wk = ov === 4 || ov === 7 ? 1 : 0;
    const bnd = runs >= 8 ? 2 : 0;
    const mom = Math.round(((runs - 5.6) * 2.5 + bnd * 3 - wk * 12) * 100) / 100;
    await db.run(
      `INSERT INTO match_momentum (match_id, innings_id, over_number, batting_team_id, runs_in_over, wickets_in_over, boundaries_in_over, momentum_score, event_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [m2Id, m2i1, ov, teamIds.IND, runs, wk, bnd, mom, wk ? 'Wicket over' : runs >= 9 ? 'Attacking over' : 'Steady rotation']
    );
  }

  // Completed Match 4 Innings summary
  await db.run(
    `INSERT INTO innings (match_id, innings_number, batting_team_id, bowling_team_id, total_runs, total_wickets, legal_balls, overs_decimal, is_completed)
     VALUES (?, 1, ?, ?, 284, 8, 300, 50.0, 1),
            (?, 2, ?, ?, 287, 6, 286, 47.4, 1)`,
    [m4Id, teamIds.AUS, teamIds.IND, m4Id, teamIds.IND, teamIds.AUS]
  );

  // Cancelled Match 5 partial innings (demonstrating mid-match cancel state)
  await db.run(
    `INSERT INTO innings (match_id, innings_number, batting_team_id, bowling_team_id, total_runs, total_wickets, legal_balls, overs_decimal, is_completed)
     VALUES (?, 1, ?, ?, 54, 2, 38, 6.2, 0)`,
    [m5Id, teamIds.ENG, teamIds.PAK]
  );
  await db.run(
    `INSERT INTO commentary (match_id, over_label, commentary_text, event_type)
     VALUES (?, '6.2', 'MATCH CANCELLED: Persistent heavy rain in Lahore forced abandonment at 54/2.', 'cancelled')`,
    [m5Id]
  );

  // Streams (Offline built-in Demo Broadcast + HLS ready URL)
  await db.run(
    `INSERT INTO streams (match_id, title, stream_url, stream_type, quality_options, status, fallback_message)
     VALUES (?, 'PAK vs AUS Live Feed — Gaddafi Stadium', 'offline-demo://match/1', 'demo', '1080p,720p,480p,360p', 'live', 'Stream paused. Live commentary continues below.'),
            (?, 'IND vs ENG Live Feed — Wankhede Stadium', 'offline-demo://match/2', 'demo', '1080p,720p,480p', 'live', 'Stream temporarily unavailable.'),
            (?, 'NZ vs SA Pre-Match Coverage', 'offline-demo://match/3', 'demo', '1080p,720p', 'upcoming', 'Stream starts 30 minutes before toss.')`,
    [m1Id, m2Id, m3Id]
  );

  // Recalculate analytics for live/completed/cancelled matches
  await recalculateMatchAnalytics(m1Id);
  await recalculateMatchAnalytics(m2Id);
  await recalculateMatchAnalytics(m4Id);
  await recalculateMatchAnalytics(m5Id);

  // News Categories & Articles
  const cats = [
    ['Match Reports', 'match-reports', 'Recaps and key turning points from international fixtures'],
    ['Match Intelligence', 'match-intelligence', 'Data-backed breakdowns of win probability and momentum'],
    ['Team News', 'team-news', 'Squad updates, injuries, and captaincy news'],
    ['Features', 'features', 'In-depth profiles and tactical cricket essays']
  ];
  const catIds = {};
  for (const c of cats) {
    const r = await db.run(`INSERT INTO article_categories (name, slug, description) VALUES (?, ?, ?)`, c);
    catIds[c[1]] = r.insertId;
  }

  const articles = [
    [
      catIds['match-reports'], m1Id,
      'Babar and Rizwan Steady Pakistan in Tense Chase Against Australia',
      'After Australia posted 178/6 behind Travis Head’s rapid 64, Babar Azam anchored the middle overs to keep Pakistan firmly in the hunt.',
      'Under lights in Lahore, Australia capitalized on the powerplay with Travis Head clearing the ropes three times inside six overs. Shaheen Shah Afridi fought back at the death with 3 for 34.\n\nIn reply, Pakistan lost Saim Ayub and Fakhar Zaman to steep bounce, but Babar Azam (41*) and Mohammad Rizwan (15*) rotated strike effortlessly to leave 87 needed from the final 10 overs.',
      'Ahsan Raza', 1
    ],
    [
      catIds['match-intelligence'], m1Id,
      'How CricPulse Momentum Metrics Tracked the Powerplay Swing in Lahore',
      'Over-by-over boundary density and wicket penalties explain why the win probability shifted 14 points inside three overs.',
      'Traditional run-rate graphs miss sudden shifts caused by dot-ball pressure and cluster wickets. CricPulse Match Intelligence weights boundary velocity alongside wicket impact and required rate delta.\n\nWhen Pat Cummins bowled Fakhar Zaman in over 7, Pakistan’s win probability dipped sharply before Rizwan’s boundary off Maxwell restored equilibrium.',
      'CricPulse Analytics Desk', 1
    ],
    [
      catIds['match-reports'], m2Id,
      'Kohli Guides India Past 140 After Archer Removes Rohit Early',
      'India’s number three absorbed early pace before unleashing classic cover drives against England’s seamers at Wankhede.',
      'Rohit Sharma’s crisp 52 gave India brisk momentum before Jofra Archer found extra bounce. Virat Kohli (44*) has since stitched together a composed rebuild with Hardik Pandya as India eye a 310+ total.',
      'Meera Nair', 1
    ],
    [
      catIds['team-news'], m3Id,
      'Mitchell Santner Readies Spin Blueprint Ahead of South Africa Clash',
      'New Zealand’s white-ball captain highlights middle-over squeeze ahead of the Group A T20I in Wellington.',
      'With short square boundaries at Basin Reserve, New Zealand plan to mix pace-off cutters with tight left-arm spin against South Africa’s power hitters Heinrich Klaasen and Aiden Markram.',
      'Liam Carter', 0
    ],
    [
      catIds['features'], m4Id,
      'The Art of Modern ODI Chasing: Lessons from Melbourne',
      'Inside the pacing strategy that helped India hunt down 285 with 14 balls to spare at the MCG.',
      'Rather than taking high-variance risks during overs 15–35, modern ODI chases thrive on keeping wickets in hand until the final ten overs where boundary percentages climb steeply.',
      'CricPulse Editorial', 0
    ],
    [
      catIds['team-news'], m5Id,
      'Lahore Warm-Up Abandoned Due to Persistent Rain',
      'Match officials called off the Pakistan vs England warm-up fixture after 6.2 overs with persistent showers.',
      'Despite groundstaff efforts at Gaddafi Stadium, standing water on the outfield forced an official abandonment. All partial innings figures remain archived in the CricPulse match record.',
      'Tariq Mahmood', 0
    ]
  ];

  for (const a of articles) {
    await db.run(
      `INSERT INTO articles (category_id, match_id, title, summary, content, author, is_featured) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      a
    );
  }

  return { seeded: true, message: 'CricPulse database seeded across all 18 tables.' };
}

if (require.main === module) {
  (async () => {
    await db.initDatabase();
    const res = await seedIfEmpty(true);
    console.log(res.message);
    await db.closeDatabase();
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { seedIfEmpty };
