import { useMemo, useState } from 'react';
import { api } from '../../api/endpoints.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { asArray } from '../../lib/safe.js';
import { ordinal } from '../../lib/text.js';
import { EmptyState, ErrorState } from '../StateViews.jsx';

const LABELS = { wicket: 'W', four: '4', six: '6' };

export default function Commentary({ matchId, innings }) {
  const { data, loading, error, reload } = useAsync(() => api.matches.commentary(matchId), [matchId]);
  const [filter, setFilter] = useState('all');

  // The match page has already joined this match's Socket.IO room; refresh on new commentary.
  useLiveRefresh(() => reload({ silent: true }), ['new_commentary', 'score_update'], 200);

  const inningsList = asArray(innings);
  const rows = useMemo(() => {
    const all = asArray(data);
    return filter === 'all' ? all : all.filter((r) => String(r.innings_number) === filter);
  }, [data, filter]);

  if (loading && !data) return <div className="skeleton" style={{ height: 260 }} aria-hidden="true" />;
  if (error && !data) return <ErrorState error={error} onRetry={reload} title="Couldn’t load commentary" />;
  if (asArray(data).length === 0) {
    return (
      <EmptyState title="No commentary yet">
        Ball-by-ball commentary appears here as the match is played.
      </EmptyState>
    );
  }

  return (
    <div>
      {inningsList.length > 1 && (
        <div className="chip-row" role="tablist" aria-label="Innings">
          <button type="button" role="tab" aria-selected={filter === 'all'} className={`chip${filter === 'all' ? ' is-on' : ''}`} onClick={() => setFilter('all')}>
            All innings
          </button>
          {inningsList.map((i) => (
            <button
              key={i.id}
              type="button"
              role="tab"
              aria-selected={filter === String(i.innings_number)}
              className={`chip${filter === String(i.innings_number) ? ' is-on' : ''}`}
              onClick={() => setFilter(String(i.innings_number))}
            >
              {ordinal(i.innings_number)} innings
              <span className="chip-count">{i.batting_short}</span>
            </button>
          ))}
        </div>
      )}

      <ol className="comm-list">
        {rows.map((r) => (
          <li key={r.id} className={`comm-item is-${r.event_type || 'normal'}`}>
            <span className="comm-over num">{r.over_label}</span>
            <span className={`comm-tag${LABELS[r.event_type] ? '' : ' is-empty'}`} aria-label={r.event_type}>
              {LABELS[r.event_type] || ''}
            </span>
            <p>{r.commentary_text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
