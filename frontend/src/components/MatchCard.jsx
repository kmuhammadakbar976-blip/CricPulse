import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import TeamBadge from './TeamBadge.jsx';
import { fmtOvers, inningsFor, teamScoreText } from '../lib/format.js';
import { statusLine } from '../lib/match.js';

export function StatusBadge({ status }) {
  if (status === 'live')
    return (
      <span className="badge badge-live">
        <span className="pulse-dot" aria-hidden="true" />
        Live
      </span>
    );
  if (status === 'upcoming') return <span className="badge badge-accent">Upcoming</span>;
  if (status === 'cancelled') return <span className="badge badge-muted">Cancelled</span>;
  return <span className="badge">Result</span>;
}

function TeamLine({ match, side }) {
  const id = match[`team${side}_id`];
  const innings = inningsFor(match, id);
  const last = innings[innings.length - 1];
  const won = match.status === 'completed' && Number(match.winner_id) === Number(id);
  const lost = match.status === 'completed' && match.winner_id && !won;

  return (
    <div className={`mcard-team${won ? ' is-winner' : ''}${lost ? ' is-loser' : ''}`}>
      <TeamBadge short={match[`team${side}_short`]} color={match[`team${side}_color`]} />
      <span className="mcard-name">{match[`team${side}_name`]}</span>
      <span className="mcard-score">
        {innings.length ? (
          <>
            <b className="num">{teamScoreText(match, id)}</b>
            {match.status === 'live' && last && !last.is_completed && (
              <small>{fmtOvers(last.overs_decimal)} ov</small>
            )}
          </>
        ) : (
          <small>{match.status === 'upcoming' ? '' : 'Yet to bat'}</small>
        )}
      </span>
    </div>
  );
}

export default function MatchCard({ match }) {
  const venue = [match.venue_name, match.venue_city].filter(Boolean).join(', ');
  const c1 = match.team1_color || 'var(--accent)';
  const c2 = match.team2_color || 'var(--straw)';
  return (
    <Link to={`/match/${match.id}`} className={`mcard is-${match.status}`}>
      <span
        className="mcard-kit"
        aria-hidden="true"
        style={{ background: `linear-gradient(90deg, ${c1} 50%, ${c2} 50%)` }}
      />
      <div className="mcard-top">
        <span className="badge">{match.format}</span>
        <span className="mcard-tour">{match.tournament_short || match.tournament_name || ''}</span>
        <StatusBadge status={match.status} />
      </div>

      <TeamLine match={match} side={1} />
      <TeamLine match={match} side={2} />

      <p className="mcard-result">{statusLine(match)}</p>
      {venue && (
        <p className="mcard-venue">
          <MapPin size={13} aria-hidden="true" />
          {venue}
        </p>
      )}
    </Link>
  );
}
