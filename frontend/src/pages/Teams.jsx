import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api/endpoints.js';
import { useAsync } from '../hooks/useAsync.js';
import { asArray } from '../lib/safe.js';
import PageHeader from '../components/PageHeader.jsx';
import TeamCard from '../components/TeamCard.jsx';
import { CardSkeletons, EmptyState, ErrorState } from '../components/StateViews.jsx';
import '../styles/teams.css';

const SORTS = [
  { key: 'name', label: 'Name' },
  { key: 'ranking_t20', label: 'T20 ranking' },
  { key: 'ranking_odi', label: 'ODI ranking' },
  { key: 'ranking_test', label: 'Test ranking' }
];

export default function Teams() {
  const { data, loading, error, reload } = useAsync(() => api.teams.list(), []);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name');

  const teams = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = asArray(data).filter(
      (t) => !needle || [t.name, t.short_name, t.country, t.captain_name, t.coach].filter(Boolean).join(' ').toLowerCase().includes(needle)
    );
    return list.sort((a, b) => {
      if (sort === 'name') return String(a.name).localeCompare(String(b.name));
      // Teams without a ranking go last
      return (a[sort] || 999) - (b[sort] || 999);
    });
  }, [data, query, sort]);

  return (
    <div className="container page-pad">
      <PageHeader title="Teams" subtitle="National sides, their rankings, captains and squads." />

      <div className="filters">
        <label className="field field-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            placeholder="Search by team, country or captain"
            aria-label="Search teams"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="sr-only">Sort teams</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort teams by">
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                Sort: {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading && <CardSkeletons count={6} height={220} />}
      {error && <ErrorState error={error} onRetry={reload} title="Couldn’t load teams" />}
      {!loading && !error && teams.length === 0 && (
        <EmptyState title="No teams found">{query ? 'Try a different search.' : 'Teams added in the admin console appear here.'}</EmptyState>
      )}
      {teams.length > 0 && (
        <div className="team-grid">
          {teams.map((t) => (
            <TeamCard key={t.id} team={t} />
          ))}
        </div>
      )}
    </div>
  );
}
