import { useSearchParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader.jsx';
import Leaderboard from '../components/stats/Leaderboard.jsx';
import Compare from '../components/stats/Compare.jsx';
import { FORMATS, METRICS } from '../lib/stats.js';
import '../styles/stats.css';

const VIEWS = [
  { key: 'leaderboard', label: 'Leaderboards' },
  { key: 'compare', label: 'Compare players' }
];

export default function Stats() {
  const [params, setParams] = useSearchParams();
  const view = VIEWS.some((v) => v.key === params.get('view')) ? params.get('view') : 'leaderboard';
  const format = FORMATS.includes(params.get('format')) ? params.get('format') : 'T20';
  const metric = METRICS.some((m) => m.key === params.get('metric')) ? params.get('metric') : METRICS[0].key;
  const p1 = params.get('p1') || '';
  const p2 = params.get('p2') || '';

  // Merge changes into the URL so every view can be bookmarked or shared
  const update = (patch) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
        return next;
      },
      { replace: true }
    );

  return (
    <div className="container page-pad">
      <PageHeader title="Player stats" subtitle="See who leads each format, or put two players head to head." />

      <div className="tabs" role="tablist" aria-label="Stats views">
        {VIEWS.map((v) => (
          <button key={v.key} type="button" role="tab" aria-selected={view === v.key} className={`tab${view === v.key ? ' is-on' : ''}`} onClick={() => update({ view: v.key })}>
            {v.label}
          </button>
        ))}
      </div>

      {view === 'leaderboard' ? (
        <Leaderboard format={format} metricKey={metric} onFormat={(f) => update({ format: f })} onMetric={(m) => update({ metric: m })} />
      ) : (
        <Compare p1={p1} p2={p2} format={format} onChange={update} />
      )}
    </div>
  );
}
