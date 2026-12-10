import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Tv } from 'lucide-react';
import TeamBadge from './TeamBadge.jsx';
import { StatusBadge } from './MatchCard.jsx';
import { fmtMatchDate, fmtOvers, fmtScore, inningsFor } from '../lib/format.js';
import { chaseInfo, currentInnings, statusLine } from '../lib/match.js';

// Decorative pitch seen from above: creases and stumps at both ends.
function PitchArt() {
  return (
    <svg className="hero-pitch" viewBox="0 0 120 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x="14" y="0" width="92" height="520" fill="var(--straw)" opacity="0.16" />
      <g stroke="#fff" strokeWidth="1.6" opacity="0.32">
        <line x1="0" x2="120" y1="64" y2="64" />
        <line x1="0" x2="120" y1="456" y2="456" />
        <line x1="24" x2="24" y1="40" y2="64" />
        <line x1="96" x2="96" y1="40" y2="64" />
        <line x1="24" x2="24" y1="456" y2="480" />
        <line x1="96" x2="96" y1="456" y2="480" />
      </g>
      <g stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.5">
        <line x1="54" x2="54" y1="30" y2="52" />
        <line x1="60" x2="60" y1="30" y2="52" />
        <line x1="66" x2="66" y1="30" y2="52" />
        <line x1="54" x2="54" y1="468" y2="490" />
        <line x1="60" x2="60" y1="468" y2="490" />
        <line x1="66" x2="66" y1="468" y2="490" />
      </g>
    </svg>
  );
}

export function ScoreRow({ match, side, current }) {
  const id = match[`team${side}_id`];
  const innings = inningsFor(match, id);
  const batting = match.status === 'live' && current && Number(current.batting_team_id) === Number(id);
  const won = match.status === 'completed' && Number(match.winner_id) === Number(id);

  return (
    <div className={`sb-row${batting ? ' is-batting' : ''}${won ? ' is-winner' : ''}`}>
      <TeamBadge short={match[`team${side}_short`]} color={match[`team${side}_color`]} size="lg" />
      <div className="sb-team">
        <span className="sb-name">{match[`team${side}_name`]}</span>
        {batting && <span className="sb-bat">Batting</span>}
        {won && <span className="sb-bat sb-won">Winner</span>}
      </div>
      <div className="sb-score">
        {innings.length ? (
          innings.map((inn) => (
            <div key={inn.id} className={`sb-inn${inn === current && match.status === 'live' ? ' is-current' : ''}`}>
              <span className="num sb-runs">{fmtScore(inn)}</span>
              <span className="sb-overs">{fmtOvers(inn.overs_decimal)} ov</span>
            </div>
          ))
        ) : (
          <span className="sb-yet">{match.status === 'upcoming' ? 'Not started' : match.status === 'cancelled' ? '' : 'Yet to bat'}</span>
        )}
      </div>
    </div>
  );
}

export function WinProbability({ match, prob }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [match.id]);

  const t1 = Math.round(prob.team1WinProb ?? 0);
  const t2 = Math.round(prob.team2WinProb ?? 0);
  const draw = Math.round(prob.drawProb ?? 0);
  const w = (v) => (ready ? `${v}%` : '0%');

  return (
    <div className="prob">
      <div className="prob-head">
        <span>Win probability</span>
      </div>
      <div className="prob-labels num">
        <span>
          {match.team1_short} {t1}%
        </span>
        {draw > 0 && <span>Draw {draw}%</span>}
        <span>
          {t2}% {match.team2_short}
        </span>
      </div>
      <div
        className="prob-bar"
        role="img"
        aria-label={`Win probability: ${match.team1_name} ${t1} percent, ${match.team2_name} ${t2} percent`}
      >
        <span style={{ width: w(t1), background: match.team1_color }} />
        {draw > 0 && <span style={{ width: w(draw), background: 'var(--text-faint)' }} />}
        <span style={{ width: w(t2), background: match.team2_color }} />
      </div>
    </div>
  );
}

export default function LiveHero({ match, commentary, prob }) {
  const current = currentInnings(match);
  const chase = chaseInfo(match);
  const rates = current?.rates;
  const crr = rates?.crr ?? match.current_run_rate;
  const rrr = rates?.rrr ?? match.required_run_rate;
  const isLive = match.status === 'live';
  const venue = [match.venue_name, match.venue_city].filter(Boolean).join(', ');
  const toss =
    match.toss_winner_short && match.toss_decision
      ? `${match.toss_winner_short} won the toss and chose to ${match.toss_decision}`
      : '';
  const rrrBehind = chase && Number(rrr) > Number(crr);

  return (
    <section className="hero" aria-label="Featured match">
      <PitchArt />
      <div className="hero-body">
        <div className="hero-top">
          <StatusBadge status={match.status} />
          <span className="badge">{match.format}</span>
          <span className="hero-tour">{match.tournament_name}</span>
        </div>

        <h1 className="hero-title">{match.title}</h1>

        <div className="scoreboard">
          <ScoreRow match={match} side={1} current={current} />
          <ScoreRow match={match} side={2} current={current} />
        </div>

        <p className={`hero-line${isLive ? ' is-live' : ''}`}>{statusLine(match)}</p>

        {chase && isLive && (
          <div className="chase" aria-hidden="true">
            <div className="chase-fill" style={{ width: `${Math.min(100, (current.total_runs / chase.target) * 100)}%` }} />
          </div>
        )}

        {isLive && (
          <div className="stat-pills">
            {crr != null && (
              <div className="pill">
                <span>Run rate</span>
                <b className="num">{Number(crr).toFixed(2)}</b>
              </div>
            )}
            {chase && rrr != null && (
              <div className={`pill ${rrrBehind ? 'is-behind' : 'is-ahead'}`}>
                <span>Required</span>
                <b className="num">{Number(rrr).toFixed(2)}</b>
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

        {isLive && prob && <WinProbability match={match} prob={prob} />}

        {commentary && (
          <p className={`hero-comm${commentary.event_type === 'wicket' ? ' is-wicket' : ''}`}>
            <b className="num">{commentary.over_label}</b>
            <span>{commentary.commentary_text}</span>
          </p>
        )}

        <div className="hero-foot">
          <div className="hero-meta">
            {venue && (
              <span>
                <MapPin size={14} aria-hidden="true" /> {venue}
              </span>
            )}
            {!isLive && match.match_date && <span>{fmtMatchDate(match.match_date)}</span>}
            {toss && <span>{toss}</span>}
          </div>
          <div className="hero-actions">
            <Link to={`/match/${match.id}`} className="btn btn-primary">
              Open match centre
            </Link>
            {isLive && (
              <Link to={`/streams?match=${match.id}`} className="btn">
                <Tv size={16} aria-hidden="true" />
                Watch live
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
