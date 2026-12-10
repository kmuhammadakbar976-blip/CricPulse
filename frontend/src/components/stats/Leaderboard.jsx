import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/endpoints.js';
import { useAsync } from '../../hooks/useAsync.js';
import { asArray, num } from '../../lib/safe.js';
import { FORMATS, METRICS } from '../../lib/stats.js';
import { EmptyState, ErrorState } from '../StateViews.jsx';

export default function Leaderboard({ format, metricKey, onFormat, onMetric }) {
  const metric = METRICS.find((m) => m.key === metricKey) || METRICS[0];
  const { data, loading, error, reload } = useAsync(() => api.players.leaderboard(format), [format]);

  const rows = useMemo(() => {
    const list = asArray(data).filter(metric.eligible);
    list.sort((a, b) => (metric.dir === 'asc' ? num(a[metric.key]) - num(b[metric.key]) : num(b[metric.key]) - num(a[metric.key])));
    return list.slice(0, 15);
  }, [data, metric]);

  const best = rows[0] ? num(rows[0][metric.key]) : 1;
  // Bars show distance from the best: bigger is better for every measure
  const share = (v) => (metric.dir === 'asc' ? (num(v) > 0 ? best / num(v) : 0) : best > 0 ? num(v) / best : 0);

  return (
    <section aria-label="Leaderboards">
      <div className="stats-controls">
        <div className="seg" role="tablist" aria-label="Format">
          {FORMATS.map((f) => (
            <button key={f} type="button" role="tab" aria-selected={format === f} className={format === f ? 'is-on' : ''} onClick={() => onFormat(f)}>
              {f}
            </button>
          ))}
        </div>
        <div className="chip-row compact" role="tablist" aria-label="Measure">
          {METRICS.map((m) => (
            <button key={m.key} type="button" role="tab" aria-selected={m.key === metric.key} className={`chip${m.key === metric.key ? ' is-on' : ''}`} onClick={() => onMetric(m.key)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {metric.note && <p className="stats-note">{metric.note}</p>}

      {loading && !data && <div className="skeleton" style={{ height: 320 }} aria-hidden="true" />}
      {error && !data && <ErrorState error={error} onRetry={reload} title="Couldn’t load the leaderboard" />}
      {!loading && !error && rows.length === 0 && <EmptyState title="Nobody ranked yet">No {format} {metric.label.toLowerCase()} recorded.</EmptyState>}

      {rows.length > 0 && (
        <div className="table-scroll">
          <table className="tbl lb-tbl">
            <caption className="sr-only">
              {format} leaderboard by {metric.label}
            </caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Player</th>
                <th scope="col">Matches</th>
                <th scope="col" className="lb-measure">
                  {metric.label}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className={i === 0 ? 'is-top' : ''}>
                  <td className="num lb-rank">{i + 1}</td>
                  <td>
                    <Link to={`/players/${r.player_id}`} className="lb-player">
                      <span className="lb-name">{r.name}</span>
                      <span className="lb-meta">
                        <span className="badge">{r.team_short}</span> {r.role}
                      </span>
                    </Link>
                  </td>
                  <td className="num">{num(r.matches_played)}</td>
                  <td className="lb-measure">
                    <div className="lb-value">
                      <b className="num">{metric.fmt(r[metric.key])}</b>
                      <span className="lb-bar" aria-hidden="true">
                        <span style={{ width: `${Math.max(3, share(r[metric.key]) * 100)}%`, background: r.team_color || 'var(--accent)' }} />
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
