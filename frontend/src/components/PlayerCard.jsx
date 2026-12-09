import { Link } from 'react-router-dom';
import { readableOn } from '../lib/format.js';
import { initials } from '../lib/text.js';

export const bowlingLabel = (style) => (style && style !== 'None' ? style : '');

export default function PlayerCard({ player }) {
  const bowl = bowlingLabel(player.bowling_style);
  return (
    <Link to={`/players/${player.id}`} className="pcard">
      <span
        className="avatar pcard-avatar"
        style={{ background: player.team_color || 'var(--surface-2)', color: readableOn(player.team_color) }}
      >
        {initials(player.name)}
      </span>
      <div className="pcard-body">
        <h3>{player.name}</h3>
        <p className="pcard-role">{player.role}</p>
        <p className="pcard-styles">
          {player.batting_style}
          {bowl ? `, ${bowl}` : ''}
        </p>
      </div>
      <div className="pcard-side">
        <span className="badge">{player.team_short}</span>
        {player.jersey_number != null && <b className="num">#{player.jersey_number}</b>}
      </div>
    </Link>
  );
}
