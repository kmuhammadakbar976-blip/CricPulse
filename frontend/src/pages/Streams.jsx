import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/endpoints.js';
import { useAsync } from '../hooks/useAsync.js';
import { useMatchLive } from '../hooks/useMatchLive.js';
import { useLiveRefresh } from '../hooks/useLiveRefresh.js';
import { asArray } from '../lib/safe.js';
import PageHeader from '../components/PageHeader.jsx';
import StreamPlayer from '../components/StreamPlayer.jsx';
import StreamScore from '../components/StreamScore.jsx';
import { EmptyState, ErrorState } from '../components/StateViews.jsx';
import '../styles/streams.css';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'ended', label: 'Ended' }
];

// The backend lists live and upcoming streams; anything else counts as ended
const statusOf = (s) => (s.status === 'live' || s.status === 'upcoming' ? s.status : 'ended');

function StatusPill({ status }) {
  if (status === 'live')
    return (
      <span className="badge badge-live">
        <span className="pulse-dot" aria-hidden="true" />
        Live
      </span>
    );
  if (status === 'upcoming') return <span className="badge badge-accent">Upcoming</span>;
  return <span className="badge badge-muted">Ended</span>;
}

// Selected stream: player plus live score for its match
function Viewer({ stream }) {
  const { data } = useMatchLive(stream.match_id);
  const details = data?.details;
  const match = details ? { ...details.match, innings: asArray(details.innings) } : null;
  return (
    <div className="viewer">
      <StreamPlayer stream={{ ...stream, status: statusOf(stream) }} match={match} />
      <div className="viewer-meta">
        <div>
          <h2>{stream.title}</h2>
          <p>{stream.match_title}</p>
        </div>
        <StatusPill status={statusOf(stream)} />
      </div>
      <StreamScore details={details} />
    </div>
  );
}

export default function Streams() {
  const [params, setParams] = useSearchParams();
  const filter = params.get('filter') || 'all';
  const selectedMatch = params.get('match');

  const { data, loading, error, reload } = useAsync(() => api.streams.list(), []);
  useLiveRefresh(() => reload({ silent: true }));

  const streams = asArray(data);
  const counts = useMemo(() => {
    const c = { all: streams.length, live: 0, upcoming: 0, ended: 0 };
    streams.forEach((s) => {
      c[statusOf(s)] += 1;
    });
    return c;
  }, [streams]);

  const listed = filter === 'all' ? streams : streams.filter((s) => statusOf(s) === filter);
  const selected =
    streams.find((s) => String(s.match_id) === selectedMatch) || streams.find((s) => statusOf(s) === 'live') || streams[0] || null;

  const select = (s) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    next.set('match', String(s.match_id));
    return next;
  }, { replace: true });

  const setFilter = (key) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (key === 'all') next.delete('filter');
      else next.set('filter', key);
      return next;
    }, { replace: true });

  return (
    <div className="container page-pad">
      <PageHeader title="Streams" subtitle="Watch live broadcasts with the scorecard and commentary alongside." />

      {loading && !data && <div className="skeleton" style={{ height: 420, borderRadius: 16 }} aria-hidden="true" />}
      {error && !data && <ErrorState error={error} onRetry={reload} title="Couldn’t load streams" />}
      {!loading && !error && streams.length === 0 && (
        <EmptyState title="No streams yet">
          Streams added in the admin console appear here.{' '}
          <Link to="/matches" className="inline-link">
            Browse matches
          </Link>
        </EmptyState>
      )}

      {selected && (
        <div className="streams-layout">
          <Viewer key={selected.id} stream={selected} />

          <aside aria-label="All streams">
            <div className="chip-row" role="tablist" aria-label="Stream status">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.key}
                  className={`chip${filter === f.key ? ' is-on' : ''}`}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                  <span className="chip-count num">{counts[f.key]}</span>
                </button>
              ))}
            </div>

            {listed.length === 0 && <p className="sc-empty">No {filter} streams.</p>}
            <ul className="stream-list">
              {listed.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className={`stream-item${s.id === selected.id ? ' is-on' : ''}`}
                    aria-pressed={s.id === selected.id}
                    onClick={() => select(s)}
                  >
                    <span className="stream-item-top">
                      <StatusPill status={statusOf(s)} />
                      <span className="badge">{s.format}</span>
                    </span>
                    <span className="stream-item-title">{s.match_title}</span>
                    <span className="stream-item-sub">
                      {s.team1_short} v {s.team2_short}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}
