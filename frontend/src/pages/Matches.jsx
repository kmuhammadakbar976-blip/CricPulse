import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { api } from '../api/endpoints.js';
import { useAsync } from '../hooks/useAsync.js';
import { useLiveRefresh } from '../hooks/useLiveRefresh.js';
import { asArray } from '../lib/safe.js';
import { sortByDateAsc, sortByDateDesc } from '../lib/match.js';
import PageHeader from '../components/PageHeader.jsx';
import MatchCard from '../components/MatchCard.jsx';
import { CardSkeletons, EmptyState, ErrorState } from '../components/StateViews.jsx';
import '../styles/matches.css';

const STATUSES = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' }
];

const SECTION_TITLES = {
  live: 'Live now',
  upcoming: 'Upcoming',
  completed: 'Results',
  cancelled: 'Cancelled'
};

export default function Matches() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const format = params.get('format') || 'all';
  const tournament = params.get('tournament') || 'all';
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

  const matchesQ = useAsync(() => api.matches.list(), []);
  const tournamentsQ = useAsync(() => api.meta.tournaments().catch(() => []), []);
  useLiveRefresh(() => matchesQ.reload({ silent: true }));

  const all = asArray(matchesQ.data);
  const formats = useMemo(() => [...new Set(all.map((m) => m.format).filter(Boolean))], [all]);
  const tournaments = asArray(tournamentsQ.data);

  // Everything except the status filter, so the status chips can show matching counts
  const base = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((m) => {
      if (format !== 'all' && m.format !== format) return false;
      if (tournament !== 'all' && String(m.tournament_id) !== tournament) return false;
      if (!needle) return true;
      const haystack = [m.title, m.team1_name, m.team2_name, m.venue_name, m.venue_city, m.tournament_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [all, format, tournament, q]);

  const counts = useMemo(() => {
    const c = { all: base.length, live: 0, upcoming: 0, completed: 0, cancelled: 0 };
    base.forEach((m) => {
      if (c[m.status] !== undefined) c[m.status] += 1;
    });
    return c;
  }, [base]);

  const sections = useMemo(() => {
    const byStatus = (s) => base.filter((m) => m.status === s);
    const live = byStatus('live');
    const upcoming = byStatus('upcoming').sort(sortByDateAsc);
    const completed = byStatus('completed').sort(sortByDateDesc);
    const cancelled = byStatus('cancelled').sort(sortByDateDesc);
    const groups = { live, upcoming, completed, cancelled };
    const order = status === 'all' ? ['live', 'upcoming', 'completed', 'cancelled'] : [status];
    return order.map((key) => ({ key, title: SECTION_TITLES[key], items: groups[key] || [] })).filter((s) => s.items.length);
  }, [base, status]);

  const shownCount = sections.reduce((n, s) => n + s.items.length, 0);
  const filtered = status !== 'all' || format !== 'all' || tournament !== 'all' || q.trim() !== '';

  return (
    <div className="container page-pad">
      <PageHeader title="Matches" subtitle="Fixtures, live games and results across every format." />

      <div className="filters">
        <label className="field field-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={q}
            placeholder="Search teams, venues or tournaments"
            aria-label="Search matches"
            onChange={(e) => setParam('q', e.target.value)}
          />
        </label>

        <label className="field">
          <span className="sr-only">Format</span>
          <select value={format} onChange={(e) => setParam('format', e.target.value)} aria-label="Format">
            <option value="all">All formats</option>
            {formats.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="sr-only">Tournament</span>
          <select value={tournament} onChange={(e) => setParam('tournament', e.target.value)} aria-label="Tournament">
            <option value="all">All tournaments</option>
            {tournaments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.short_name || t.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="chip-row" role="tablist" aria-label="Match status">
        {STATUSES.map((s) => (
          <button
            key={s.key}
            type="button"
            role="tab"
            aria-selected={status === s.key}
            className={`chip${status === s.key ? ' is-on' : ''}`}
            onClick={() => setParam('status', s.key)}
          >
            {s.key === 'live' && counts.live > 0 && <span className="pulse-dot chip-dot" aria-hidden="true" />}
            {s.label}
            <span className="chip-count num">{counts[s.key]}</span>
          </button>
        ))}
        {filtered && (
          <button type="button" className="chip chip-clear" onClick={() => setParams({}, { replace: true })}>
            <X size={14} aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>

      {matchesQ.loading && <CardSkeletons count={6} />}
      {matchesQ.error && <ErrorState error={matchesQ.error} onRetry={matchesQ.reload} title="Couldn’t load matches" />}

      {!matchesQ.loading && !matchesQ.error && shownCount === 0 && (
        <EmptyState title="No matches found">
          {filtered ? 'Nothing matches those filters. Try clearing one of them.' : 'Matches added in the admin console will appear here.'}
        </EmptyState>
      )}

      {sections.map((section) => (
        <section key={section.key} className="block" aria-labelledby={`sec-${section.key}`}>
          {status === 'all' && (
            <div className="section-head">
              <h2 id={`sec-${section.key}`}>{section.title}</h2>
              <span className="results-count num">{section.items.length}</span>
            </div>
          )}
          <div className="mcard-grid">
            {section.items.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
