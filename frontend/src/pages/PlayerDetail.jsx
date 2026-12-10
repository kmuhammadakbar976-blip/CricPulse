import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowLeftRight, CalendarDays } from 'lucide-react';
import { api } from '../api/endpoints.js';
import { useAsync } from '../hooks/useAsync.js';
import { asArray, num, percent } from '../lib/safe.js';
import { fmtDay, fmtOvers, readableOn } from '../lib/format.js';
import { initials } from '../lib/text.js';
import { bowlingLabel } from '../components/PlayerCard.jsx';
import { EmptyState, ErrorState } from '../components/StateViews.jsx';
import '../styles/players.css';

// Strike-rate ceilings used to scale the gauges for each format
const SR_MAX = { T20: 200, ODI: 130, Test: 90 };
const FORMAT_ORDER = ['T20', 'ODI', 'Test'];

function Gauge({ label, value, max, color, decimals = 1 }) {
  const ratio = percent(num(value), max) / 100;
  const r = 42;
  const circ = 2 * Math.PI * r;
  return (
    <div className="gauge" role="img" aria-label={`${label}: ${num(value).toFixed(decimals)}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} className="gauge-track" />
        <circle
          cx="50"
          cy="50"
          r={r}
          className="gauge-fill"
          style={{ stroke: color, strokeDasharray: `${circ * ratio} ${circ}` }}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <div className="gauge-text">
        <b className="num">{num(value).toFixed(decimals)}</b>
        <span>{label}</span>
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <b className="num">{value}</b>
    </div>
  );
}

export default function PlayerDetail() {
  const { id } = useParams();
  const { data, loading, error, reload } = useAsync(() => api.players.get(id), [id]);

  const player = data?.player;
  const stats = asArray(data?.stats);
  const formats = useMemo(
    () => FORMAT_ORDER.filter((f) => stats.some((s) => s.format === f)).concat(stats.map((s) => s.format).filter((f) => !FORMAT_ORDER.includes(f))),
    [stats]
  );

  const [format, setFormat] = useState(null);
  useEffect(() => setFormat(null), [id]);
  const active = format && formats.includes(format) ? format : formats[0];
  const s = stats.find((row) => row.format === active);

  const back = (
    <Link to="/players" className="back-link">
      <ArrowLeft size={15} aria-hidden="true" />
      All players
    </Link>
  );

  if (loading) {
    return (
      <div className="container page-pad">
        {back}
        <div className="skeleton" style={{ height: 220, borderRadius: 20 }} aria-hidden="true" />
      </div>
    );
  }
  if (error || !player) {
    const missing = error?.status === 404;
    return (
      <div className="container page-pad">
        {back}
        <ErrorState error={error} onRetry={missing ? undefined : reload} title={missing ? 'Player not found' : 'Couldn’t load this player'} />
      </div>
    );
  }

  const color = player.team_color || 'var(--accent)';
  const bowl = bowlingLabel(player.bowling_style);
  const batting = asArray(data.recentBatting);
  const bowling = asArray(data.recentBowling);
  const maxRuns = Math.max(1, ...batting.map((b) => num(b.runs)));
  const bowls = s && num(s.wickets_taken) > 0;

  return (
    <div className="container page-pad">
      {back}

      <header className="player-hero" style={{ '--team': color }}>
        <span className="avatar player-avatar" style={{ background: color, color: readableOn(player.team_color) }}>
          {initials(player.name)}
        </span>
        <div className="player-hero-main">
          <div className="player-tags">
            <span className="badge badge-accent">{player.role}</span>
            <Link to={`/teams/${player.team_id}`} className="badge">
              {player.team_name}
            </Link>
            <Link to={`/stats?view=compare&p1=${player.id}`} className="badge">
              <ArrowLeftRight size={12} aria-hidden="true" />
              Compare
            </Link>
          </div>
          <h1>{player.name}</h1>
          <p className="player-bio">{player.bio}</p>
          <dl className="player-facts">
            <div>
              <dt>Batting</dt>
              <dd>{player.batting_style || 'Unknown'}</dd>
            </div>
            {bowl && (
              <div>
                <dt>Bowling</dt>
                <dd>{bowl}</dd>
              </div>
            )}
            {player.nationality && (
              <div>
                <dt>Nationality</dt>
                <dd>{player.nationality}</dd>
              </div>
            )}
            {player.date_of_birth && (
              <div>
                <dt>Born</dt>
                <dd>{fmtDay(player.date_of_birth)}</dd>
              </div>
            )}
          </dl>
        </div>
        {player.jersey_number != null && (
          <div className="jersey" aria-label={`Jersey number ${player.jersey_number}`}>
            <span>Jersey</span>
            <b className="num">{player.jersey_number}</b>
          </div>
        )}
      </header>

      <section className="block" aria-labelledby="stats-h">
        <div className="section-head">
          <h2 id="stats-h">Career stats</h2>
          {formats.length > 0 && (
            <div className="seg" role="tablist" aria-label="Format">
              {formats.map((f) => (
                <button key={f} type="button" role="tab" aria-selected={active === f} className={active === f ? 'is-on' : ''} onClick={() => setFormat(f)}>
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>

        {!s && <EmptyState title="No career stats yet">Stats recorded in the admin console appear here.</EmptyState>}

        {s && (
          <div className="stats-layout">
            <div className="panel gauges">
              <Gauge label="Batting average" value={s.batting_average} max={60} color={color} />
              <Gauge label="Strike rate" value={s.strike_rate} max={SR_MAX[s.format] || 200} color="var(--straw)" />
            </div>
            <div className="stat-grid">
              <Stat label="Matches" value={s.matches_played} />
              <Stat label="Innings" value={s.innings_batted} />
              <Stat label="Runs" value={num(s.runs_scored).toLocaleString()} />
              <Stat label="Highest score" value={s.highest_score} />
              <Stat label="Hundreds" value={s.centuries} />
              <Stat label="Fifties" value={s.fifties} />
              {bowls && <Stat label="Wickets" value={s.wickets_taken} />}
              {bowls && <Stat label="Best bowling" value={s.best_bowling} />}
              {bowls && <Stat label="Bowling average" value={num(s.bowling_average).toFixed(1)} />}
              {bowls && <Stat label="Economy" value={num(s.economy_rate).toFixed(2)} />}
            </div>
          </div>
        )}
      </section>

      <div className="form-grid">
        <section aria-labelledby="bat-h">
          <h2 id="bat-h" className="block-title">
            Recent batting
          </h2>
          {batting.length === 0 ? (
            <p className="sc-empty">No innings recorded yet.</p>
          ) : (
            <ul className="form-list">
              {batting.map((b, i) => (
                <li key={`${b.match_id}-${i}`}>
                  <Link to={`/match/${b.match_id}`} className="form-row">
                    <div className="form-main">
                      <span className="form-title">{b.match_title}</span>
                      <span className="form-sub">
                        <CalendarDays size={12} aria-hidden="true" /> {fmtDay(b.match_date)} <span className="badge">{b.format}</span>
                      </span>
                      <div className="form-bar" aria-hidden="true">
                        <span style={{ width: `${(num(b.runs) / maxRuns) * 100}%`, background: color }} />
                      </div>
                    </div>
                    <div className="form-score num">
                      <b>
                        {b.runs}
                        {b.dismissal_text === 'not out' ? '*' : ''}
                      </b>
                      <small>
                        {b.balls_faced} balls, {b.fours}x4, {b.sixes}x6
                      </small>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="bowl-h">
          <h2 id="bowl-h" className="block-title">
            Recent bowling
          </h2>
          {bowling.length === 0 ? (
            <p className="sc-empty">No bowling spells recorded yet.</p>
          ) : (
            <ul className="form-list">
              {bowling.map((b, i) => (
                <li key={`${b.match_id}-${i}`}>
                  <Link to={`/match/${b.match_id}`} className="form-row">
                    <div className="form-main">
                      <span className="form-title">{b.match_title}</span>
                      <span className="form-sub">
                        <CalendarDays size={12} aria-hidden="true" /> {fmtDay(b.match_date)} <span className="badge">{b.format}</span>
                      </span>
                    </div>
                    <div className="form-score num">
                      <b>
                        {b.wickets}/{b.runs_conceded}
                      </b>
                      <small>
                        {fmtOvers(b.overs_decimal)} ov, econ {num(b.economy_rate).toFixed(2)}
                      </small>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
