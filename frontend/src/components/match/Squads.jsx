import { Link } from 'react-router-dom';
import TeamBadge from '../TeamBadge.jsx';
import { EmptyState } from '../StateViews.jsx';
import { asArray, num } from '../../lib/safe.js';

function PlayerRow({ p }) {
  return (
    <li>
      <Link to={`/players/${p.player_id}`} className="squad-row">
        <span className="squad-name">{p.player_name}</span>
        {num(p.is_captain) === 1 && <span className="badge badge-accent" title="Captain">C</span>}
        {num(p.is_keeper) === 1 && <span className="badge" title="Wicket-keeper">WK</span>}
        <span className="squad-role">{p.role}</span>
      </Link>
    </li>
  );
}

function TeamSquad({ match, side, squads }) {
  const id = match[`team${side}_id`];
  const mine = squads.filter((s) => Number(s.team_id) === Number(id));
  const xi = mine.filter((s) => num(s.is_playing_xi) === 1);
  const bench = mine.filter((s) => num(s.is_playing_xi) !== 1);

  return (
    <section className="squad" aria-label={`${match[`team${side}_name`]} squad`}>
      <header className="squad-head">
        <TeamBadge short={match[`team${side}_short`]} color={match[`team${side}_color`]} size="lg" />
        <h3>{match[`team${side}_name`]}</h3>
      </header>
      {mine.length === 0 ? (
        <p className="sc-empty">Squad not announced yet.</p>
      ) : (
        <>
          <h4>Playing XI</h4>
          <ul className="squad-list">{xi.map((p) => <PlayerRow key={p.id} p={p} />)}</ul>
          {bench.length > 0 && (
            <>
              <h4>On the bench</h4>
              <ul className="squad-list">{bench.map((p) => <PlayerRow key={p.id} p={p} />)}</ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

export default function Squads({ match, squads }) {
  const list = asArray(squads);
  if (list.length === 0) {
    return <EmptyState title="Squads not announced">Team lists appear here once they are confirmed.</EmptyState>;
  }
  return (
    <div className="squad-grid">
      <TeamSquad match={match} side={1} squads={list} />
      <TeamSquad match={match} side={2} squads={list} />
    </div>
  );
}
