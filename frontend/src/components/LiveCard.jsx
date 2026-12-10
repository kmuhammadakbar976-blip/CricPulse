import { Link } from 'react-router-dom';
import { MapPin, Tv } from 'lucide-react';
import TeamBadge from './TeamBadge.jsx';
import { StatusBadge } from './MatchCard.jsx';
import { fmtOvers, fmtScore, inningsFor } from '../lib/format.js';
import { chaseInfo, currentInnings, statusLine } from '../lib/match.js';
import { num, percent } from '../lib/safe.js';

function Row({ match, side, current }) {
  const id = match[`team${side}_id`];
  const innings = inningsFor(match, id);
  const batting = current && Number(current.batting_team_id) === Number(id);
  return (
    <div className={`lc-row${batting ? ' is-batting' : ''}`}>
      <TeamBadge short={match[`team${side}_short`]} color={match[`team${side}_color`]} />
      <span className="lc-name">{match[`team${side}_name`]}</span>
      <span className="lc-score">
        {innings.length ? (
          innings.map((inn) => (
            <span key={inn.id} className={inn === current ? 'is-current' : ''}>
              <b className="num">{fmtScore(inn)}</b>
              {inn === current && <small>{fmtOvers(inn.overs_decimal)} ov</small>}
            </span>
          ))
        ) : (
          <small>Yet to bat</small>
        )}
      </span>
    </div>
  );
}

// Rich live-score card: scores, overs, run rates and the chase equation.
export default function LiveCard({ match }) {
  const current = currentInnings(match);
  const chase = chaseInfo(match);
  const crr = match.current_run_rate ?? current?.rates?.crr;
  const rrr = match.required_run_rate ?? current?.rates?.rrr;
  const venue = [match.venue_name, match.venue_city].filter(Boolean).join(', ');
  const behind = chase && num(rrr) > num(crr);

  return (
    <article className="lcard">
      <Link to={`/match/${match.id}`} className="lcard-main">
        <div className="lc-top">
          <StatusBadge status={match.status} />
          <span className="badge">{match.format}</span>
          <span className="lc-tour">{match.tournament_name}</span>
        </div>

        <Row match={match} side={1} current={current} />
        <Row match={match} side={2} current={current} />

        <p className="lc-line">{statusLine(match)}</p>

        {chase && (
          <div className="lc-chase" aria-hidden="true">
            <span style={{ width: `${percent(num(current.total_runs), chase.target)}%` }} />
          </div>
        )}

        <div className="lc-stats">
          {crr != null && (
            <div>
              <span>Run rate</span>
              <b className="num">{num(crr).toFixed(2)}</b>
            </div>
          )}
          {chase && rrr != null && (
            <div className={behind ? 'is-behind' : 'is-ahead'}>
              <span>Required</span>
              <b className="num">{num(rrr).toFixed(2)}</b>
            </div>
          )}
          {chase && (
            <div>
              <span>Target</span>
              <b className="num">{chase.target}</b>
            </div>
          )}
          {chase && (
            <div>
              <span>Wickets left</span>
              <b className="num">{chase.wicketsLeft}</b>
            </div>
          )}
        </div>

        {venue && (
          <p className="lc-venue">
            <MapPin size={13} aria-hidden="true" />
            {venue}
          </p>
        )}
      </Link>

      <div className="lc-actions">
        <Link to={`/match/${match.id}`} className="btn btn-primary">
          Scorecard
        </Link>
        <Link to={`/match/${match.id}?tab=commentary`} className="btn">
          Commentary
        </Link>
        <Link to={`/streams?match=${match.id}`} className="btn" aria-label={`Watch ${match.title}`}>
          <Tv size={15} aria-hidden="true" />
          Watch
        </Link>
      </div>
    </article>
  );
}
