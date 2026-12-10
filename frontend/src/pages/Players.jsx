import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, Search, Trophy, X } from 'lucide-react';
import { api } from '../api/endpoints.js';
import { useAsync } from '../hooks/useAsync.js';
import { asArray } from '../lib/safe.js';
import PageHeader from '../components/PageHeader.jsx';
import PlayerCard from '../components/PlayerCard.jsx';
import { CardSkeletons, EmptyState, ErrorState } from '../components/StateViews.jsx';
import '../styles/players.css';

const ROLES = ['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'];

export default function Players() {
  const [params, setParams] = useSearchParams();
  const role = params.get('role') || 'all';
  const team = params.get('team') || 'all';
  const q = params.get('q') || '';

  const setParam = (key, value) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!value || value === 'all') next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true }
    );

  const playersQ = useAsync(() => api.players.list(), []);
  const teamsQ = useAsync(() => api.teams.list().catch(() => []), []);

  const players = asArray(playersQ.data);
  const teams = asArray(teamsQ.data);

  // Filter by search and team first so the role chips can show matching counts
  const base = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return players.filter((p) => {
      if (team !== 'all' && String(p.team_id) !== team) return false;
      if (!needle) return true;
      return [p.name, p.team_name, p.nationality].filter(Boolean).join(' ').toLowerCase().includes(needle);
    });
  }, [players, team, q]);

  const roleCount = (r) => (r === 'all' ? base.length : base.filter((p) => p.role === r).length);
  const shown = role === 'all' ? base : base.filter((p) => p.role === role);
  const filtered = role !== 'all' || team !== 'all' || q.trim() !== '';

  return (
    <div className="container page-pad">
      <PageHeader title="Players" subtitle="Browse every player by role and team, then open a profile for career stats.">
        <Link to="/stats" className="btn">
          <Trophy size={15} aria-hidden="true" />
          Leaderboards
        </Link>
        <Link to="/stats?view=compare" className="btn">
          <ArrowLeftRight size={15} aria-hidden="true" />
          Compare players
        </Link>
      </PageHeader>

      <div className="filters">
        <label className="field field-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={q}
            placeholder="Search players or teams"
            aria-label="Search players"
            onChange={(e) => setParam('q', e.target.value)}
          />
        </label>
        <label className="field">
          <span className="sr-only">Team</span>
          <select value={team} onChange={(e) => setParam('team', e.target.value)} aria-label="Team">
            <option value="all">All teams</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="chip-row" role="tablist" aria-label="Player role">
        {['all', ...ROLES].map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={role === r}
            className={`chip${role === r ? ' is-on' : ''}`}
            onClick={() => setParam('role', r)}
          >
            {r === 'all' ? 'All roles' : r}
            <span className="chip-count num">{roleCount(r)}</span>
          </button>
        ))}
        {filtered && (
          <button type="button" className="chip chip-clear" onClick={() => setParams({}, { replace: true })}>
            <X size={14} aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>

      {playersQ.loading && <CardSkeletons count={8} height={110} />}
      {playersQ.error && <ErrorState error={playersQ.error} onRetry={playersQ.reload} title="Couldn’t load players" />}
      {!playersQ.loading && !playersQ.error && shown.length === 0 && (
        <EmptyState title="No players found">
          {filtered ? 'Nothing matches those filters. Try clearing one of them.' : 'Players added in the admin console appear here.'}
        </EmptyState>
      )}
      {shown.length > 0 && (
        <div className="pcard-grid">
          {shown.map((p) => (
            <PlayerCard key={p.id} player={p} />
          ))}
        </div>
      )}
    </div>
  );
}
