import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Crown } from 'lucide-react';
import { api } from '../api/endpoints.js';
import { useAsync } from '../hooks/useAsync.js';
import { useLiveRefresh } from '../hooks/useLiveRefresh.js';
import { asArray, num } from '../lib/safe.js';
import { sortByDateDesc } from '../lib/match.js';
import { initials } from '../lib/text.js';
import { readableOn } from '../lib/format.js';
import TeamBadge from '../components/TeamBadge.jsx';
import MatchCard from '../components/MatchCard.jsx';
import { EmptyState, ErrorState } from '../components/StateViews.jsx';
import '../styles/teams.css';

const ROLE_ORDER = ['Batsman', 'Wicket-Keeper', 'All-Rounder', 'Bowler'];
const FORMATS = ['T20', 'ODI', 'Test'];

function Record({ matches, teamId }) {
  const done = matches.filter((m) => m.status === 'completed');
  const won = done.filter((m) => Number(m.winner_id) === Number(teamId)).length;
  const noWinner = done.filter((m) => !m.winner_id).length;
  const lost = done.length - won - noWinner;
  const pct = done.length ? Math.round((won / done.length) * 100) : 0;
  const cells = [
    ['Played', done.length],
    ['Won', won],
    ['Lost', lost],
    ['Win rate', `${pct}%`]
  ];
  return (
    <section className="panel" aria-labelledby="record-h">
      <h2 id="record-h" className="panel-title">
        Match record
      </h2>
      <div className="record-grid">
        {cells.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <b className="num">{value}</b>
          </div>
        ))}
      </div>
      <div className="record-bar" aria-hidden="true">
        <span className="won" style={{ width: `${done.length ? (won / done.length) * 100 : 0}%` }} />
        <span className="lost" style={{ width: `${done.length ? (lost / done.length) * 100 : 0}%` }} />
      </div>
      {done.length === 0 && <p className="sc-empty">No completed matches yet.</p>}
    </section>
  );
}

function TeamBatters({ team }) {
  const [format, setFormat] = useState('T20');
  const { data, loading } = useAsync(() => api.players.leaderboard(format), [format]);
  const rows = asArray(data)
    .filter((r) => r.team_short === team.short_name && num(r.runs_scored) > 0)
    .slice(0, 5);
  const max = rows[0]?.runs_scored || 1;

  return (
    <section className="panel" aria-labelledby="tb-h">
      <div className="panel-head">
        <h2 id="tb-h">Top run-scorers</h2>
        <div className="seg" role="tablist" aria-label="Format">
          {FORMATS.map((f) => (
            <button key={f} type="button" role="tab" aria-selected={format === f} className={format === f ? 'is-on' : ''} onClick={() => setFormat(f)}>
              {f}
            </button>
          ))}
        </div>
      </div>
      {loading && <div className="skeleton" style={{ height: 140 }} aria-hidden="true" />}
      {!loading && rows.length === 0 && <p className="sc-empty">No {format} batting stats for this team.</p>}
      {!loading && rows.length > 0 && (
        <ol className="bat-list">
          {rows.map((r, i) => (
            <li key={r.id}>
              <Link to={`/players/${r.player_id}`} className="bat-row">
                <span className="bat-rank num">{i + 1}</span>
                <div className="bat-main">
                  <div className="bat-line">
                    <span className="bat-name">{r.name}</span>
                    <b className="num bat-runs">{num(r.runs_scored).toLocaleString()}</b>
                  </div>
                  <div className="bat-bar" aria-hidden="true">
                    <span style={{ width: `${(r.runs_scored / max) * 100}%`, background: team.primary_color || 'var(--accent)' }} />
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default function TeamDetail() {
  const { id } = useParams();
  const teamQ = useAsync(() => api.teams.get(id), [id]);
  // Full match rows (with scores and team colours) for this team
  const matchesQ = useAsync(() => api.matches.list({ teamId: id }), [id]);
  useLiveRefresh(() => matchesQ.reload({ silent: true }));

  const team = teamQ.data?.team;
  const players = asArray(teamQ.data?.players);
  const matches = asArray(matchesQ.data);

  const groups = useMemo(() => {
    const known = ROLE_ORDER.map((role) => ({ role, items: players.filter((p) => p.role === role) }));
    const other = players.filter((p) => !ROLE_ORDER.includes(p.role));
    return [...known, { role: 'Other', items: other }].filter((g) => g.items.length);
  }, [players]);

  const back = (
    <Link to="/teams" className="back-link">
      <ArrowLeft size={15} aria-hidden="true" />
      All teams
    </Link>
  );

  if (teamQ.loading) {
    return (
      <div className="container page-pad">
        {back}
        <div className="skeleton" style={{ height: 240, borderRadius: 20 }} aria-hidden="true" />
      </div>
    );
  }
  if (teamQ.error || !team) {
    const missing = teamQ.error?.status === 404;
    return (
      <div className="container page-pad">
        {back}
        <ErrorState error={teamQ.error} onRetry={missing ? undefined : teamQ.reload} title={missing ? 'Team not found' : 'Couldn’t load this team'} />
      </div>
    );
  }

  const color = team.primary_color || 'var(--accent)';
  const upcoming = matches.filter((m) => m.status === 'live' || m.status === 'upcoming');
  const recent = matches.filter((m) => m.status === 'completed' || m.status === 'cancelled').sort(sortByDateDesc);

  return (
    <div className="container page-pad">
      {back}

      <header className="team-hero" style={{ '--team': color, '--team-ink': readableOn(team.primary_color) }}>
        <TeamBadge short={team.short_name} color={team.primary_color} size="lg" />
        <div className="team-hero-main">
          <h1>{team.name}</h1>
          <p>{team.description || team.country}</p>
          <dl className="team-hero-facts">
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
              <dt>Country</dt>
              <dd>{team.country}</dd>
            </div>
          </dl>
        </div>
        <ul className="rank-row rank-row-lg" aria-label="Rankings">
          {[
            ['T20', team.ranking_t20],
            ['ODI', team.ranking_odi],
            ['Test', team.ranking_test]
          ].map(([label, rank]) =>
            rank ? (
              <li key={label}>
                <span>{label}</span>
                <b className="num">#{rank}</b>
              </li>
            ) : null
          )}
        </ul>
      </header>

      <div className="team-layout">
        <div>
          <section aria-labelledby="squad-h">
            <h2 id="squad-h" className="block-title">
              Squad <span className="num">{players.length}</span>
            </h2>
            {players.length === 0 && <EmptyState title="No players yet">Players added in the admin console appear here.</EmptyState>}
            {groups.map((g) => (
              <div key={g.role} className="role-group">
                <h3>{g.role === 'Batsman' ? 'Batters' : g.role === 'Bowler' ? 'Bowlers' : g.role === 'All-Rounder' ? 'All-rounders' : g.role === 'Wicket-Keeper' ? 'Wicket-keepers' : g.role}</h3>
                <ul className="player-chips">
                  {g.items.map((p) => (
                    <li key={p.id}>
                      <Link to={`/players/${p.id}`} className="player-chip">
                        <span className="avatar" style={{ width: 38, height: 38, fontSize: 14, background: color, color: readableOn(team.primary_color) }}>
                          {initials(p.name)}
                        </span>
                        <span className="player-chip-name">{p.name}</span>
                        {p.jersey_number != null && <small className="num">#{p.jersey_number}</small>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          {upcoming.length > 0 && (
            <section className="block" aria-labelledby="up-h">
              <h2 id="up-h" className="block-title">
                Live and upcoming
              </h2>
              <div className="mcard-grid">
                {upcoming.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          )}

          <section className="block" aria-labelledby="rec-h">
            <h2 id="rec-h" className="block-title">
              Recent matches
            </h2>
            {matchesQ.loading && <div className="skeleton" style={{ height: 170 }} aria-hidden="true" />}
            {!matchesQ.loading && recent.length === 0 && <EmptyState title="No results yet" />}
            {recent.length > 0 && (
              <div className="mcard-grid">
                {recent.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="team-side">
          <Record matches={matches} teamId={team.id} />
          <TeamBatters team={team} />
        </aside>
      </div>
    </div>
  );
}
