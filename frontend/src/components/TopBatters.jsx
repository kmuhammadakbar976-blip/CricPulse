import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/endpoints.js';
import { useAsync } from '../hooks/useAsync.js';
import { EmptyState, ErrorState } from './StateViews.jsx';

const FORMATS = ['T20', 'ODI', 'Test'];

export default function TopBatters() {
  const [format, setFormat] = useState('T20');
  const { data, loading, error, reload } = useAsync(() => api.players.leaderboard(format), [format]);

  const rows = (data || []).filter((r) => r.runs_scored > 0).slice(0, 6);
  const max = rows[0]?.runs_scored || 1;

  return (
    <section className="panel" aria-labelledby="top-batters">
      <div className="panel-head">
        <h2 id="top-batters">Top run-scorers</h2>
        <div className="seg" role="tablist" aria-label="Format">
          {FORMATS.map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={format === f}
              className={format === f ? 'is-on' : ''}
              onClick={() => setFormat(f)}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="bat-list" aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="skeleton" style={{ height: 44 }} />
          ))}
        </div>
      )}
      {error && <ErrorState error={error} onRetry={reload} title="Couldn’t load the leaderboard" />}
      {!loading && !error && rows.length === 0 && <EmptyState title="No stats yet">No {format} runs recorded.</EmptyState>}

      {!loading && !error && rows.length > 0 && (
        <ol className="bat-list">
          {rows.map((r, i) => (
            <li key={r.id}>
              <Link to={`/players/${r.player_id}`} className="bat-row">
                <span className="bat-rank num">{i + 1}</span>
                <div className="bat-main">
                  <div className="bat-line">
                    <span className="bat-name">{r.name}</span>
                    <span className="bat-team">{r.team_short}</span>
                    <b className="num bat-runs">{r.runs_scored.toLocaleString()}</b>
                  </div>
                  <div className="bat-bar" aria-hidden="true">
                    <span style={{ width: `${(r.runs_scored / max) * 100}%`, background: r.team_color || 'var(--accent)' }} />
                  </div>
                  <div className="bat-sub num">
                    <span>Avg {Number(r.batting_average).toFixed(1)}</span>
                    <span>SR {Number(r.strike_rate).toFixed(1)}</span>
                    <span>{r.centuries} hundreds</span>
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
