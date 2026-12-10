import { num } from './safe.js';

export const FORMATS = ['T20', 'ODI', 'Test'];

// Leaderboard measures. `min` filters out players with too little data to rank fairly.
export const METRICS = [
  { key: 'runs_scored', label: 'Runs', dir: 'desc', eligible: (r) => num(r.runs_scored) > 0, fmt: (v) => num(v).toLocaleString() },
  {
    key: 'batting_average',
    label: 'Batting average',
    dir: 'desc',
    note: 'Minimum 5 innings.',
    eligible: (r) => num(r.innings_batted) >= 5,
    fmt: (v) => num(v).toFixed(1)
  },
  {
    key: 'strike_rate',
    label: 'Strike rate',
    dir: 'desc',
    note: 'Minimum 5 innings.',
    eligible: (r) => num(r.innings_batted) >= 5,
    fmt: (v) => num(v).toFixed(1)
  },
  { key: 'centuries', label: 'Hundreds', dir: 'desc', eligible: (r) => num(r.centuries) > 0, fmt: (v) => num(v) },
  { key: 'wickets_taken', label: 'Wickets', dir: 'desc', eligible: (r) => num(r.wickets_taken) > 0, fmt: (v) => num(v) },
  {
    key: 'economy_rate',
    label: 'Economy',
    dir: 'asc',
    note: 'Bowlers with at least one wicket. Lower is better.',
    eligible: (r) => num(r.wickets_taken) > 0 && num(r.economy_rate) > 0,
    fmt: (v) => num(v).toFixed(2)
  }
];

// Rows in the head-to-head table. better: which direction wins; null means no winner is picked.
export const COMPARE_ROWS = [
  { key: 'matches_played', label: 'Matches', better: null, group: 'bat' },
  { key: 'innings_batted', label: 'Innings', better: null, group: 'bat' },
  { key: 'runs_scored', label: 'Runs', better: 'high', group: 'bat', fmt: (v) => num(v).toLocaleString() },
  { key: 'highest_score', label: 'Highest score', better: 'high', group: 'bat' },
  { key: 'batting_average', label: 'Average', better: 'high', group: 'bat', fmt: (v) => num(v).toFixed(1) },
  { key: 'strike_rate', label: 'Strike rate', better: 'high', group: 'bat', fmt: (v) => num(v).toFixed(1) },
  { key: 'centuries', label: 'Hundreds', better: 'high', group: 'bat' },
  { key: 'fifties', label: 'Fifties', better: 'high', group: 'bat' },
  { key: 'wickets_taken', label: 'Wickets', better: 'high', group: 'bowl' },
  { key: 'bowling_average', label: 'Bowling average', better: 'low', group: 'bowl', fmt: (v) => num(v).toFixed(1) },
  { key: 'economy_rate', label: 'Economy', better: 'low', group: 'bowl', fmt: (v) => num(v).toFixed(2) }
];
