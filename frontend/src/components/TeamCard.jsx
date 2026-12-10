import { Link } from 'react-router-dom';
import { Crown, Users } from 'lucide-react';
import TeamBadge from './TeamBadge.jsx';

const RANKS = [
  ['T20', 'ranking_t20'],
  ['ODI', 'ranking_odi'],
  ['Test', 'ranking_test']
];

export default function TeamCard({ team }) {
  return (
    <Link to={`/teams/${team.id}`} className="team-card">
      <span className="team-band" style={{ background: team.primary_color || 'var(--accent)' }} aria-hidden="true" />
      <div className="team-card-top">
        <TeamBadge short={team.short_name} color={team.primary_color} size="lg" />
        <div>
          <h3>{team.name}</h3>
          <p>{team.country}</p>
        </div>
      </div>

      <ul className="rank-row" aria-label="Rankings">
        {RANKS.map(([label, key]) =>
          team[key] ? (
            <li key={label}>
              <span>{label}</span>
              <b className="num">#{team[key]}</b>
            </li>
          ) : null
        )}
      </ul>

      <dl className="team-facts">
        {team.captain_name && (
          <div>
            <dt>
              <Crown size={13} aria-hidden="true" /> Captain
            </dt>
            <dd>{team.captain_name}</dd>
          </div>
        )}
        {team.coach && (
          <div>
            <dt>Coach</dt>
            <dd>{team.coach}</dd>
          </div>
        )}
        <div>
          <dt>
            <Users size={13} aria-hidden="true" /> Squad
          </dt>
          <dd className="num">{team.player_count ?? 0} players</dd>
        </div>
      </dl>
    </Link>
  );
}
