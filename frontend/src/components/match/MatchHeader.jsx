import { Link } from 'react-router-dom';
import { CalendarDays, CloudRain, Coins, MapPin, Tv } from 'lucide-react';
import { ScoreRow, WinProbability } from '../LiveHero.jsx';
import { StatusBadge } from '../MatchCard.jsx';
import { fmtMatchDate } from '../../lib/format.js';
import { chaseInfo, currentInnings, statusLine } from '../../lib/match.js';
import { asArray, num, percent } from '../../lib/safe.js';

export default function MatchHeader({ match, innings, stream, prob }) {
  const m = { ...match, innings: asArray(innings) };
  const current = currentInnings(m);
  const chase = chaseInfo(m);
  const isLive = m.status === 'live';
  const rates = current?.rates;
  const crr = rates?.crr;
  const rrr = rates?.rrr;
  const behind = chase && num(rrr) > num(crr);
  const venue = [m.venue_name, m.venue_city].filter(Boolean).join(', ');
  const toss =
    m.toss_winner_name && m.toss_decision ? `${m.toss_winner_name} won the toss and chose to ${m.toss_decision}` : '';
  const rainReduced = Boolean(m.rain_reduced);

  return (
    <section className="hero mh" aria-label="Match summary">
      <div className="hero-body">
        <div className="hero-top">
          <StatusBadge status={m.status} />
          <span className="badge">{m.format}</span>
          {m.tournament_name && <span className="hero-tour">{m.tournament_name}</span>}
        </div>

        <h1 className="hero-title">{m.title}</h1>

        <div className="scoreboard">
          <ScoreRow match={m} side={1} current={current} />
          <ScoreRow match={m} side={2} current={current} />
        </div>

        <p className={`hero-line${isLive ? ' is-live' : ''}`}>{statusLine(m)}</p>

        {chase && isLive && (
          <div className="chase" aria-hidden="true">
            <div className="chase-fill" style={{ width: `${percent(num(current.total_runs), chase.target)}%` }} />
          </div>
        )}

        {isLive && (
          <div className="stat-pills">
            {crr != null && (
              <div className="pill">
                <span>Run rate</span>
                <b className="num">{num(crr).toFixed(2)}</b>
              </div>
            )}
            {chase && rrr != null && (
              <div className={`pill ${behind ? 'is-behind' : 'is-ahead'}`}>
                <span>Required</span>
                <b className="num">{num(rrr).toFixed(2)}</b>
              </div>
            )}
            {chase && (
              <div className="pill">
                <span>Target</span>
                <b className="num">{chase.target}</b>
              </div>
            )}
            {chase && (
              <div className="pill">
                <span>Wickets in hand</span>
                <b className="num">{chase.wicketsLeft}</b>
              </div>
            )}
          </div>
        )}

        {isLive && prob && <WinProbability match={m} prob={prob} />}

        {rainReduced && (
          <p className="mh-note">
            <CloudRain size={16} aria-hidden="true" />
            <span>
              Rain-affected{m.rain_note ? `: ${m.rain_note}` : ''}
              {m.original_overs_limit ? `. Overs reduced from ${m.original_overs_limit} to ${m.overs_limit}.` : ''}
            </span>
          </p>
        )}
        <div className="hero-foot">
          <div className="hero-meta">
            {m.match_date && (
              <span>
                <CalendarDays size={14} aria-hidden="true" /> {fmtMatchDate(m.match_date)}
              </span>
            )}
            {venue && (
              <span>
                <MapPin size={14} aria-hidden="true" /> {venue}
              </span>
            )}
            {toss && (
              <span>
                <Coins size={14} aria-hidden="true" /> {toss}
              </span>
            )}
          </div>
          {stream && stream.status !== 'ended' && (
            <div className="hero-actions">
              <Link to={`/streams?match=${m.id}`} className="btn btn-primary">
                <Tv size={16} aria-hidden="true" />
                {stream.status === 'live' ? 'Watch live' : 'View stream'}
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
