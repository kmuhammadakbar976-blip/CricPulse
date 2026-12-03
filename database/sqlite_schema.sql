-- CricPulse Offline SQLite Schema (18 Tables mirroring mysql_schema.sql)
PRAGMA foreign_keys = ON;

-- 1. Teams
CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  country TEXT NOT NULL,
  logo_url TEXT,
  primary_color TEXT DEFAULT '#0f766e',
  ranking_test INTEGER DEFAULT NULL,
  ranking_odi INTEGER DEFAULT NULL,
  ranking_t20 INTEGER DEFAULT NULL,
  coach TEXT,
  captain_name TEXT,
  description TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 2. Players
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  team_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT,
  nationality TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper')),
  batting_style TEXT DEFAULT 'Right-handed',
  bowling_style TEXT DEFAULT 'None',
  date_of_birth TEXT NULL,
  jersey_number INTEGER NULL,
  photo_url TEXT,
  bio TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
);

-- 17. Venues
CREATE TABLE IF NOT EXISTS venues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  country TEXT NOT NULL,
  capacity INTEGER DEFAULT 30000,
  pitch_type TEXT DEFAULT 'Balanced'
);

-- 10. Tournaments
CREATE TABLE IF NOT EXISTS tournaments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('Test', 'ODI', 'T20', 'Village')),
  season TEXT NOT NULL,
  start_date TEXT NULL,
  end_date TEXT NULL
);

-- 3. Matches
CREATE TABLE IF NOT EXISTS matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tournament_id INTEGER NULL,
  venue_id INTEGER NULL,
  team1_id INTEGER NOT NULL,
  team2_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('Test', 'ODI', 'T20', 'Village')),
  match_mode TEXT NOT NULL DEFAULT 'international' CHECK (match_mode IN ('international', 'village')),
  players_per_side INTEGER NOT NULL DEFAULT 11,
  overs_limit INTEGER NOT NULL DEFAULT 20,
  original_overs_limit INTEGER NULL,
  rain_reduced INTEGER NOT NULL DEFAULT 0,
  rain_note TEXT DEFAULT NULL,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'completed', 'cancelled')),
  match_date TEXT NOT NULL,
  toss_winner_id INTEGER NULL,
  toss_decision TEXT NULL CHECK (toss_decision IN ('bat', 'bowl') OR toss_decision IS NULL),
  winner_id INTEGER NULL,
  result_summary TEXT DEFAULT '',
  cancel_reason TEXT DEFAULT NULL,
  cancelled_at TEXT NULL,
  is_featured INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE SET NULL,
  FOREIGN KEY (venue_id) REFERENCES venues(id) ON DELETE SET NULL,
  FOREIGN KEY (team1_id) REFERENCES teams(id) ON DELETE CASCADE,
  FOREIGN KEY (team2_id) REFERENCES teams(id) ON DELETE CASCADE,
  FOREIGN KEY (toss_winner_id) REFERENCES teams(id) ON DELETE SET NULL,
  FOREIGN KEY (winner_id) REFERENCES teams(id) ON DELETE SET NULL
);

-- 18. Match Squads
CREATE TABLE IF NOT EXISTS match_squads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  team_id INTEGER NOT NULL,
  player_id INTEGER NOT NULL,
  is_playing_xi INTEGER DEFAULT 1,
  is_captain INTEGER DEFAULT 0,
  is_keeper INTEGER DEFAULT 0,
  UNIQUE (match_id, player_id),
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- 4. Innings
CREATE TABLE IF NOT EXISTS innings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  innings_number INTEGER NOT NULL,
  batting_team_id INTEGER NOT NULL,
  bowling_team_id INTEGER NOT NULL,
  total_runs INTEGER NOT NULL DEFAULT 0,
  total_wickets INTEGER NOT NULL DEFAULT 0,
  legal_balls INTEGER NOT NULL DEFAULT 0,
  overs_decimal REAL NOT NULL DEFAULT 0.0,
  extras_wides INTEGER NOT NULL DEFAULT 0,
  extras_noballs INTEGER NOT NULL DEFAULT 0,
  extras_byes INTEGER NOT NULL DEFAULT 0,
  extras_legbyes INTEGER NOT NULL DEFAULT 0,
  target_runs INTEGER NULL,
  is_completed INTEGER NOT NULL DEFAULT 0,
  UNIQUE (match_id, innings_number),
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (batting_team_id) REFERENCES teams(id) ON DELETE CASCADE,
  FOREIGN KEY (bowling_team_id) REFERENCES teams(id) ON DELETE CASCADE
);

-- 5. Ball Events
CREATE TABLE IF NOT EXISTS ball_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  innings_id INTEGER NOT NULL,
  over_number INTEGER NOT NULL,
  ball_number INTEGER NOT NULL,
  batsman_id INTEGER NOT NULL,
  non_striker_id INTEGER NULL,
  bowler_id INTEGER NOT NULL,
  runs_batsman INTEGER NOT NULL DEFAULT 0,
  extras INTEGER NOT NULL DEFAULT 0,
  extra_type TEXT NOT NULL DEFAULT 'none' CHECK (extra_type IN ('none', 'wide', 'noball', 'bye', 'legbye')),
  is_four INTEGER NOT NULL DEFAULT 0,
  is_six INTEGER NOT NULL DEFAULT 0,
  is_wicket INTEGER NOT NULL DEFAULT 0,
  wicket_type TEXT NOT NULL DEFAULT 'none' CHECK (wicket_type IN ('none', 'bowled', 'caught', 'lbw', 'runout', 'stumped', 'hitwicket')),
  dismissed_player_id INTEGER NULL,
  fielder_id INTEGER NULL,
  total_runs_after INTEGER NOT NULL DEFAULT 0,
  total_wickets_after INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  FOREIGN KEY (batsman_id) REFERENCES players(id) ON DELETE CASCADE,
  FOREIGN KEY (non_striker_id) REFERENCES players(id) ON DELETE SET NULL,
  FOREIGN KEY (bowler_id) REFERENCES players(id) ON DELETE CASCADE,
  FOREIGN KEY (dismissed_player_id) REFERENCES players(id) ON DELETE SET NULL,
  FOREIGN KEY (fielder_id) REFERENCES players(id) ON DELETE SET NULL
);

-- 6. Batting Performances
CREATE TABLE IF NOT EXISTS batting_performances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  innings_id INTEGER NOT NULL,
  player_id INTEGER NOT NULL,
  batting_order INTEGER NOT NULL DEFAULT 1,
  runs INTEGER NOT NULL DEFAULT 0,
  balls_faced INTEGER NOT NULL DEFAULT 0,
  fours INTEGER NOT NULL DEFAULT 0,
  sixes INTEGER NOT NULL DEFAULT 0,
  strike_rate REAL NOT NULL DEFAULT 0.0,
  is_out INTEGER NOT NULL DEFAULT 0,
  dismissal_text TEXT DEFAULT 'not out',
  is_on_strike INTEGER NOT NULL DEFAULT 0,
  UNIQUE (innings_id, player_id),
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- 7. Bowling Performances
CREATE TABLE IF NOT EXISTS bowling_performances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  innings_id INTEGER NOT NULL,
  player_id INTEGER NOT NULL,
  legal_balls INTEGER NOT NULL DEFAULT 0,
  overs_decimal REAL NOT NULL DEFAULT 0.0,
  maidens INTEGER NOT NULL DEFAULT 0,
  runs_conceded INTEGER NOT NULL DEFAULT 0,
  wickets INTEGER NOT NULL DEFAULT 0,
  economy_rate REAL NOT NULL DEFAULT 0.0,
  wides INTEGER NOT NULL DEFAULT 0,
  noballs INTEGER NOT NULL DEFAULT 0,
  UNIQUE (innings_id, player_id),
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- 8. Partnerships
CREATE TABLE IF NOT EXISTS partnerships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  innings_id INTEGER NOT NULL,
  wicket_number INTEGER NOT NULL,
  batsman1_id INTEGER NOT NULL,
  batsman2_id INTEGER NOT NULL,
  runs INTEGER NOT NULL DEFAULT 0,
  balls INTEGER NOT NULL DEFAULT 0,
  batsman1_runs INTEGER NOT NULL DEFAULT 0,
  batsman2_runs INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  FOREIGN KEY (batsman1_id) REFERENCES players(id) ON DELETE CASCADE,
  FOREIGN KEY (batsman2_id) REFERENCES players(id) ON DELETE CASCADE
);

-- 9. Commentary
CREATE TABLE IF NOT EXISTS commentary (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  innings_id INTEGER NULL,
  ball_event_id INTEGER NULL,
  over_label TEXT NOT NULL DEFAULT '0.0',
  commentary_text TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'normal' CHECK (event_type IN ('normal', 'four', 'six', 'wicket', 'milestone', 'status', 'cancelled')),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  FOREIGN KEY (ball_event_id) REFERENCES ball_events(id) ON DELETE SET NULL
);

-- 12. Article Categories
CREATE TABLE IF NOT EXISTS article_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT ''
);

-- 11. Articles
CREATE TABLE IF NOT EXISTS articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL,
  match_id INTEGER NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  content TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT 'CricPulse Editorial',
  image_url TEXT,
  is_featured INTEGER NOT NULL DEFAULT 0,
  published_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES article_categories(id) ON DELETE CASCADE,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE SET NULL
);

-- 13. Player Statistics
CREATE TABLE IF NOT EXISTS player_statistics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('Test', 'ODI', 'T20', 'Village')),
  matches_played INTEGER NOT NULL DEFAULT 0,
  innings_batted INTEGER NOT NULL DEFAULT 0,
  runs_scored INTEGER NOT NULL DEFAULT 0,
  highest_score INTEGER NOT NULL DEFAULT 0,
  batting_average REAL NOT NULL DEFAULT 0.0,
  strike_rate REAL NOT NULL DEFAULT 0.0,
  centuries INTEGER NOT NULL DEFAULT 0,
  fifties INTEGER NOT NULL DEFAULT 0,
  wickets_taken INTEGER NOT NULL DEFAULT 0,
  best_bowling TEXT DEFAULT '0/0',
  bowling_average REAL NOT NULL DEFAULT 0.0,
  economy_rate REAL NOT NULL DEFAULT 0.0,
  UNIQUE (player_id, format),
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- 14. Streams
CREATE TABLE IF NOT EXISTS streams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  stream_url TEXT NOT NULL,
  stream_type TEXT NOT NULL DEFAULT 'demo' CHECK (stream_type IN ('hls', 'mp4', 'demo')),
  quality_options TEXT DEFAULT '1080p,720p,480p,360p',
  status TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'offline', 'upcoming')),
  fallback_message TEXT DEFAULT 'Stream currently unavailable. Follow live ball-by-ball updates below.',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
);

-- 15. Match Predictions
CREATE TABLE IF NOT EXISTS match_predictions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  innings_id INTEGER NULL,
  over_number INTEGER NOT NULL DEFAULT 0,
  team1_win_prob REAL NOT NULL DEFAULT 50.0,
  team2_win_prob REAL NOT NULL DEFAULT 50.0,
  draw_prob REAL NOT NULL DEFAULT 0.0,
  current_run_rate REAL NOT NULL DEFAULT 0.0,
  required_run_rate REAL NOT NULL DEFAULT 0.0,
  insight_summary TEXT DEFAULT '',
  recorded_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE
);

-- 16. Match Momentum
CREATE TABLE IF NOT EXISTS match_momentum (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  innings_id INTEGER NOT NULL,
  over_number INTEGER NOT NULL,
  batting_team_id INTEGER NOT NULL,
  runs_in_over INTEGER NOT NULL DEFAULT 0,
  wickets_in_over INTEGER NOT NULL DEFAULT 0,
  boundaries_in_over INTEGER NOT NULL DEFAULT 0,
  momentum_score REAL NOT NULL DEFAULT 0.0,
  event_note TEXT DEFAULT '',
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  FOREIGN KEY (batting_team_id) REFERENCES teams(id) ON DELETE CASCADE
);
