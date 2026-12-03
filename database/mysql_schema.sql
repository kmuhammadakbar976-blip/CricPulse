-- CricPulse MySQL 8.0+ Relational Database Schema (18 Tables)
-- Matches Section 4 of the CricPulse Project Proposal

CREATE DATABASE IF NOT EXISTS cricpulse CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cricpulse;

-- 1. Teams
CREATE TABLE IF NOT EXISTS teams (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  short_name VARCHAR(10) NOT NULL,
  country VARCHAR(100) NOT NULL,
  logo_url VARCHAR(255),
  primary_color VARCHAR(20) DEFAULT '#0f766e',
  ranking_test INT DEFAULT NULL,
  ranking_odi INT DEFAULT NULL,
  ranking_t20 INT DEFAULT NULL,
  coach VARCHAR(120),
  captain_name VARCHAR(120),
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Players
CREATE TABLE IF NOT EXISTS players (
  id INT AUTO_INCREMENT PRIMARY KEY,
  team_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  short_name VARCHAR(60),
  nationality VARCHAR(100) NOT NULL,
  role ENUM('Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper') NOT NULL,
  batting_style VARCHAR(80) DEFAULT 'Right-handed',
  bowling_style VARCHAR(80) DEFAULT 'None',
  date_of_birth DATE NULL,
  jersey_number INT NULL,
  photo_url VARCHAR(255),
  bio TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_players_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
);

-- 17. Venues (created before matches for FK)
CREATE TABLE IF NOT EXISTS venues (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  city VARCHAR(100) NOT NULL,
  country VARCHAR(100) NOT NULL,
  capacity INT DEFAULT 30000,
  pitch_type VARCHAR(100) DEFAULT 'Balanced'
);

-- 10. Tournaments (created before matches for FK)
CREATE TABLE IF NOT EXISTS tournaments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  short_name VARCHAR(30) NOT NULL,
  format ENUM('Test', 'ODI', 'T20', 'Village') NOT NULL,
  season VARCHAR(40) NOT NULL,
  start_date DATE NULL,
  end_date DATE NULL
);

-- 3. Matches
CREATE TABLE IF NOT EXISTS matches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tournament_id INT NULL,
  venue_id INT NULL,
  team1_id INT NOT NULL,
  team2_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  format ENUM('Test', 'ODI', 'T20', 'Village') NOT NULL,
  match_mode ENUM('international', 'village') NOT NULL DEFAULT 'international',
  players_per_side INT NOT NULL DEFAULT 11,
  overs_limit INT NOT NULL DEFAULT 20,
  original_overs_limit INT NULL,
  rain_reduced TINYINT(1) NOT NULL DEFAULT 0,
  rain_note VARCHAR(255) DEFAULT NULL,
  status ENUM('upcoming', 'live', 'completed', 'cancelled') NOT NULL DEFAULT 'upcoming',
  match_date DATETIME NOT NULL,
  toss_winner_id INT NULL,
  toss_decision ENUM('bat', 'bowl') NULL,
  winner_id INT NULL,
  result_summary VARCHAR(255) DEFAULT '',
  cancel_reason VARCHAR(255) DEFAULT NULL,
  cancelled_at DATETIME NULL,
  is_featured TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_matches_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE SET NULL,
  CONSTRAINT fk_matches_venue FOREIGN KEY (venue_id) REFERENCES venues(id) ON DELETE SET NULL,
  CONSTRAINT fk_matches_team1 FOREIGN KEY (team1_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_matches_team2 FOREIGN KEY (team2_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_matches_toss FOREIGN KEY (toss_winner_id) REFERENCES teams(id) ON DELETE SET NULL,
  CONSTRAINT fk_matches_winner FOREIGN KEY (winner_id) REFERENCES teams(id) ON DELETE SET NULL
);

-- 18. Match Squads
CREATE TABLE IF NOT EXISTS match_squads (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  team_id INT NOT NULL,
  player_id INT NOT NULL,
  is_playing_xi TINYINT(1) DEFAULT 1,
  is_captain TINYINT(1) DEFAULT 0,
  is_keeper TINYINT(1) DEFAULT 0,
  UNIQUE KEY uq_match_squad_player (match_id, player_id),
  CONSTRAINT fk_squad_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_squad_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_squad_player FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- 4. Innings
CREATE TABLE IF NOT EXISTS innings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  innings_number INT NOT NULL,
  batting_team_id INT NOT NULL,
  bowling_team_id INT NOT NULL,
  total_runs INT NOT NULL DEFAULT 0,
  total_wickets INT NOT NULL DEFAULT 0,
  legal_balls INT NOT NULL DEFAULT 0,
  overs_decimal DECIMAL(5,1) NOT NULL DEFAULT 0.0,
  extras_wides INT NOT NULL DEFAULT 0,
  extras_noballs INT NOT NULL DEFAULT 0,
  extras_byes INT NOT NULL DEFAULT 0,
  extras_legbyes INT NOT NULL DEFAULT 0,
  target_runs INT NULL,
  is_completed TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_match_innings (match_id, innings_number),
  CONSTRAINT fk_innings_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_innings_bat_team FOREIGN KEY (batting_team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_innings_bowl_team FOREIGN KEY (bowling_team_id) REFERENCES teams(id) ON DELETE CASCADE
);

-- 5. Ball Events
CREATE TABLE IF NOT EXISTS ball_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  innings_id INT NOT NULL,
  over_number INT NOT NULL,
  ball_number INT NOT NULL,
  batsman_id INT NOT NULL,
  non_striker_id INT NULL,
  bowler_id INT NOT NULL,
  runs_batsman INT NOT NULL DEFAULT 0,
  extras INT NOT NULL DEFAULT 0,
  extra_type ENUM('none', 'wide', 'noball', 'bye', 'legbye') NOT NULL DEFAULT 'none',
  is_four TINYINT(1) NOT NULL DEFAULT 0,
  is_six TINYINT(1) NOT NULL DEFAULT 0,
  is_wicket TINYINT(1) NOT NULL DEFAULT 0,
  wicket_type ENUM('none', 'bowled', 'caught', 'lbw', 'runout', 'stumped', 'hitwicket') NOT NULL DEFAULT 'none',
  dismissed_player_id INT NULL,
  fielder_id INT NULL,
  total_runs_after INT NOT NULL DEFAULT 0,
  total_wickets_after INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ball_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_ball_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  CONSTRAINT fk_ball_batsman FOREIGN KEY (batsman_id) REFERENCES players(id) ON DELETE CASCADE,
  CONSTRAINT fk_ball_non_striker FOREIGN KEY (non_striker_id) REFERENCES players(id) ON DELETE SET NULL,
  CONSTRAINT fk_ball_bowler FOREIGN KEY (bowler_id) REFERENCES players(id) ON DELETE CASCADE,
  CONSTRAINT fk_ball_dismissed FOREIGN KEY (dismissed_player_id) REFERENCES players(id) ON DELETE SET NULL,
  CONSTRAINT fk_ball_fielder FOREIGN KEY (fielder_id) REFERENCES players(id) ON DELETE SET NULL
);

-- 6. Batting Performances
CREATE TABLE IF NOT EXISTS batting_performances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  innings_id INT NOT NULL,
  player_id INT NOT NULL,
  batting_order INT NOT NULL DEFAULT 1,
  runs INT NOT NULL DEFAULT 0,
  balls_faced INT NOT NULL DEFAULT 0,
  fours INT NOT NULL DEFAULT 0,
  sixes INT NOT NULL DEFAULT 0,
  strike_rate DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  is_out TINYINT(1) NOT NULL DEFAULT 0,
  dismissal_text VARCHAR(160) DEFAULT 'not out',
  is_on_strike TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_bat_perf (innings_id, player_id),
  CONSTRAINT fk_batperf_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_batperf_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  CONSTRAINT fk_batperf_player FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- 7. Bowling Performances
CREATE TABLE IF NOT EXISTS bowling_performances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  innings_id INT NOT NULL,
  player_id INT NOT NULL,
  legal_balls INT NOT NULL DEFAULT 0,
  overs_decimal DECIMAL(5,1) NOT NULL DEFAULT 0.0,
  maidens INT NOT NULL DEFAULT 0,
  runs_conceded INT NOT NULL DEFAULT 0,
  wickets INT NOT NULL DEFAULT 0,
  economy_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  wides INT NOT NULL DEFAULT 0,
  noballs INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_bowl_perf (innings_id, player_id),
  CONSTRAINT fk_bowlperf_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_bowlperf_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  CONSTRAINT fk_bowlperf_player FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- 8. Partnerships
CREATE TABLE IF NOT EXISTS partnerships (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  innings_id INT NOT NULL,
  wicket_number INT NOT NULL,
  batsman1_id INT NOT NULL,
  batsman2_id INT NOT NULL,
  runs INT NOT NULL DEFAULT 0,
  balls INT NOT NULL DEFAULT 0,
  batsman1_runs INT NOT NULL DEFAULT 0,
  batsman2_runs INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_part_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_part_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  CONSTRAINT fk_part_bat1 FOREIGN KEY (batsman1_id) REFERENCES players(id) ON DELETE CASCADE,
  CONSTRAINT fk_part_bat2 FOREIGN KEY (batsman2_id) REFERENCES players(id) ON DELETE CASCADE
);

-- 9. Commentary
CREATE TABLE IF NOT EXISTS commentary (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  innings_id INT NULL,
  ball_event_id INT NULL,
  over_label VARCHAR(15) NOT NULL DEFAULT '0.0',
  commentary_text TEXT NOT NULL,
  event_type ENUM('normal', 'four', 'six', 'wicket', 'milestone', 'status', 'cancelled') NOT NULL DEFAULT 'normal',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_comm_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_comm_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  CONSTRAINT fk_comm_ball FOREIGN KEY (ball_event_id) REFERENCES ball_events(id) ON DELETE SET NULL
);

-- 12. Article Categories (created before articles for FK)
CREATE TABLE IF NOT EXISTS article_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  description VARCHAR(255) DEFAULT ''
);

-- 11. Articles
CREATE TABLE IF NOT EXISTS articles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  match_id INT NULL,
  title VARCHAR(220) NOT NULL,
  summary VARCHAR(400) NOT NULL,
  content TEXT NOT NULL,
  author VARCHAR(100) NOT NULL DEFAULT 'CricPulse Editorial',
  image_url VARCHAR(255),
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  published_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_articles_cat FOREIGN KEY (category_id) REFERENCES article_categories(id) ON DELETE CASCADE,
  CONSTRAINT fk_articles_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE SET NULL
);

-- 13. Player Statistics
CREATE TABLE IF NOT EXISTS player_statistics (
  id INT AUTO_INCREMENT PRIMARY KEY,
  player_id INT NOT NULL,
  format ENUM('Test', 'ODI', 'T20', 'Village') NOT NULL,
  matches_played INT NOT NULL DEFAULT 0,
  innings_batted INT NOT NULL DEFAULT 0,
  runs_scored INT NOT NULL DEFAULT 0,
  highest_score INT NOT NULL DEFAULT 0,
  batting_average DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  strike_rate DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  centuries INT NOT NULL DEFAULT 0,
  fifties INT NOT NULL DEFAULT 0,
  wickets_taken INT NOT NULL DEFAULT 0,
  best_bowling VARCHAR(20) DEFAULT '0/0',
  bowling_average DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  economy_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  UNIQUE KEY uq_player_format_stats (player_id, format),
  CONSTRAINT fk_stats_player FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- 14. Streams
CREATE TABLE IF NOT EXISTS streams (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  title VARCHAR(180) NOT NULL,
  stream_url VARCHAR(500) NOT NULL,
  stream_type ENUM('hls', 'mp4', 'demo') NOT NULL DEFAULT 'demo',
  quality_options VARCHAR(120) DEFAULT '1080p,720p,480p,360p',
  status ENUM('live', 'offline', 'upcoming') NOT NULL DEFAULT 'live',
  fallback_message VARCHAR(255) DEFAULT 'Stream currently unavailable. Follow live ball-by-ball updates below.',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_streams_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
);

-- 15. Match Predictions
CREATE TABLE IF NOT EXISTS match_predictions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  innings_id INT NULL,
  over_number INT NOT NULL DEFAULT 0,
  team1_win_prob DECIMAL(5,2) NOT NULL DEFAULT 50.00,
  team2_win_prob DECIMAL(5,2) NOT NULL DEFAULT 50.00,
  draw_prob DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  current_run_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  required_run_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  insight_summary VARCHAR(300) DEFAULT '',
  recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pred_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_pred_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE
);

-- 16. Match Momentum
CREATE TABLE IF NOT EXISTS match_momentum (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  innings_id INT NOT NULL,
  over_number INT NOT NULL,
  batting_team_id INT NOT NULL,
  runs_in_over INT NOT NULL DEFAULT 0,
  wickets_in_over INT NOT NULL DEFAULT 0,
  boundaries_in_over INT NOT NULL DEFAULT 0,
  momentum_score DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  event_note VARCHAR(200) DEFAULT '',
  CONSTRAINT fk_mom_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_mom_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  CONSTRAINT fk_mom_team FOREIGN KEY (batting_team_id) REFERENCES teams(id) ON DELETE CASCADE
);
