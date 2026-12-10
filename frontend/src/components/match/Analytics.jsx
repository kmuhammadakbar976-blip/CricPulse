import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Info, TrendingUp } from 'lucide-react';
import { api } from '../../api/endpoints.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { asArray, num } from '../../lib/safe.js';
import { ordinal } from '../../lib/text.js';
import { WinProbability } from '../LiveHero.jsx';
import { EmptyState, ErrorState } from '../StateViews.jsx';
import '../../styles/analytics.css';

// Blend a team colour with the page text colour so it stays readable in both themes
const readable = (hex) => (hex ? `color-mix(in srgb, ${hex} 72%, var(--text))` : 'var(--accent)');

const AXIS = { fill: 'var(--text-faint)', fontSize: 12 };
const GRID = 'var(--line)';

function Tip({ active, payload, label, render }) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tip">{render(payload[0].payload, label)}</div>;
}

function ChartCard({ title, note, children }) {
  return (
    <section className="chart-card">
      <header>
        <h3>{title}</h3>
        {note && <p>{note}</p>}
      </header>
      {children}
    </section>
  );
}

function ProbabilityChart({ match, timeline }) {
  const data = timeline.map((t) => ({
    over: num(t.over_number),
    t1: num(t.team1_win_prob),
    t2: num(t.team2_win_prob),
    draw: num(t.draw_prob),
    summary: t.insight_summary
  }));
  const hasDraw = data.some((d) => d.draw > 0);

  if (data.length === 0) {
    return <p className="chart-empty">The win-probability line builds as the match is played.</p>;
  }
  return (
    <>
      <div className="chart-box" role="img" aria-label="Win probability by over for each team">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: -8 }}>
            <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="over" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} label={{ value: 'Over', position: 'insideBottomRight', offset: -2, fill: 'var(--text-faint)', fontSize: 12 }} />
            <YAxis domain={[0, 100]} tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
            <ReferenceLine y={50} stroke="var(--line-strong)" />
            <Tooltip
              cursor={{ stroke: 'var(--line-strong)' }}
              content={
                <Tip
                  render={(d, over) => (
                    <>
                      <b>After over {over}</b>
                      <span>
                        {match.team1_short} {d.t1}%
                      </span>
                      <span>
                        {match.team2_short} {d.t2}%
                      </span>
                      {d.draw > 0 && <span>Draw {d.draw}%</span>}
                    </>
                  )}
                />
              }
            />
            <Legend iconType="plainline" wrapperStyle={{ fontSize: 13, color: 'var(--text-dim)' }} />
            <Line type="monotone" dataKey="t1" name={match.team1_short} stroke={readable(match.team1_color)} strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} isAnimationActive={false} />
            <Line type="monotone" dataKey="t2" name={match.team2_short} stroke={readable(match.team2_color)} strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} isAnimationActive={false} />
            {hasDraw && <Line type="monotone" dataKey="draw" name="Draw" stroke="var(--text-faint)" strokeDasharray="5 4" strokeWidth={2} dot={false} isAnimationActive={false} />}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {data.length < 2 && <p className="chart-foot">Only one reading so far. The line fills in as more overs are bowled.</p>}
    </>
  );
}

function MomentumChart({ rows, innings }) {
  const ids = [...new Set(rows.map((r) => r.innings_id))];
  const [picked, setPicked] = useState(null);
  const active = ids.includes(picked) ? picked : ids[ids.length - 1];
  const data = rows
    .filter((r) => r.innings_id === active)
    .map((r) => ({
      over: num(r.over_number),
      score: num(r.momentum_score),
      runs: num(r.runs_in_over),
      wickets: num(r.wickets_in_over),
      boundaries: num(r.boundaries_in_over),
      note: r.event_note,
      team: r.batting_short
    }));

  const labelFor = (id) => {
    const inn = innings.find((i) => i.id === id);
    const first = rows.find((r) => r.innings_id === id);
    return inn ? `${ordinal(inn.innings_number)} innings (${inn.batting_short})` : first?.batting_short || 'Innings';
  };

  if (rows.length === 0) return <p className="chart-empty">Momentum appears once the first over has been bowled.</p>;

  return (
    <>
      {ids.length > 1 && (
        <div className="chip-row compact" role="tablist" aria-label="Innings">
          {ids.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={id === active} className={`chip${id === active ? ' is-on' : ''}`} onClick={() => setPicked(id)}>
              {labelFor(id)}
            </button>
          ))}
        </div>
      )}

      <div className="chart-box" role="img" aria-label="Momentum score by over">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: -8 }}>
            <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="over" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} />
            <ReferenceLine y={0} stroke="var(--line-strong)" />
            <Tooltip
              cursor={{ fill: 'var(--surface-2)' }}
              content={
                <Tip
                  render={(d) => (
                    <>
                      <b>
                        Over {d.over} ({d.team} batting)
                      </b>
                      <span>Momentum {d.score > 0 ? '+' : ''}{d.score}</span>
                      <span>
                        {d.runs} runs, {d.wickets} wicket{d.wickets === 1 ? '' : 's'}
                      </span>
                      {d.note && <span>{d.note}</span>}
                    </>
                  )}
                />
              }
            />
            <Bar dataKey="score" radius={[3, 3, 0, 0]} isAnimationActive={false}>
              {data.map((d) => (
                <Cell key={d.over} fill={d.score >= 0 ? 'var(--accent)' : 'var(--ball)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="chart-foot">
        <span className="key key-pos" /> Above zero: the batting side is on top. <span className="key key-neg" /> Below zero: the bowlers are.
      </p>
    </>
  );
}

function RunsChart({ rows }) {
  const data = rows.map((r) => ({
    over: num(r.over_number),
    inn: r.innings_id,
    runs: num(r.runs_in_over),
    wickets: num(r.wickets_in_over),
    boundaries: num(r.boundaries_in_over),
    team: r.batting_short
  }));
  const ids = [...new Set(data.map((d) => d.inn))];
  const last = ids[ids.length - 1];
  const view = data.filter((d) => d.inn === last);
  if (view.length === 0) return <p className="chart-empty">Runs per over appear once play begins.</p>;

  return (
    <>
      <div className="chart-box" role="img" aria-label="Runs scored in each over">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={view} margin={{ top: 8, right: 16, bottom: 4, left: -8 }}>
            <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="over" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              cursor={{ fill: 'var(--surface-2)' }}
              content={
                <Tip
                  render={(d) => (
                    <>
                      <b>
                        Over {d.over} ({d.team})
                      </b>
                      <span>{d.runs} runs</span>
                      <span>
                        {d.boundaries} boundar{d.boundaries === 1 ? 'y' : 'ies'}, {d.wickets} wicket{d.wickets === 1 ? '' : 's'}
                      </span>
                    </>
                  )}
                />
              }
            />
            <Bar dataKey="runs" radius={[3, 3, 0, 0]} isAnimationActive={false}>
              {view.map((d) => (
                <Cell key={d.over} fill={d.wickets > 0 ? 'var(--ball)' : d.boundaries > 0 ? 'var(--accent)' : 'var(--straw)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="chart-foot">
        <span className="key key-neg" /> Over with a wicket <span className="key key-pos" /> With a boundary <span className="key key-dot" /> Quiet over. Latest innings shown.
      </p>
    </>
  );
}

const INSIGHT_ICONS = { positive: TrendingUp, warning: AlertTriangle, negative: AlertTriangle, info: Info };

export default function Analytics({ match, innings }) {
  const q = useAsync(async () => {
    const [probability, momentum, insights] = await Promise.all([
      api.analytics.probability(match.id).catch(() => null),
      api.analytics.momentum(match.id).catch(() => []),
      api.analytics.insights(match.id).catch(() => [])
    ]);
    return { probability, momentum: asArray(momentum), insights: asArray(insights) };
  }, [match.id]);
  useLiveRefresh(() => q.reload({ silent: true }), ['score_update', 'analytics_update'], 300);

  const inningsList = asArray(innings);
  const latest = q.data?.probability?.latest;
  const timeline = useMemo(() => asArray(q.data?.probability?.timeline), [q.data]);

  if (q.loading && !q.data) return <div className="skeleton" style={{ height: 320 }} aria-hidden="true" />;
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} title="Couldn’t load analytics" />;

  const nothing = !latest && timeline.length === 0 && q.data.momentum.length === 0 && q.data.insights.length === 0;
  if (nothing) return <EmptyState title="No analytics yet">Charts appear once the match is under way.</EmptyState>;

  return (
    <div className="analytics">
      {q.data.insights.length > 0 && (
        <ul className="insights" aria-label="Match insights">
          {q.data.insights.map((i, n) => {
            const Icon = INSIGHT_ICONS[i.type] || Info;
            return (
              <li key={n} className={`insight is-${INSIGHT_ICONS[i.type] ? i.type : 'info'}`}>
                <Icon size={20} aria-hidden="true" />
                <div>
                  <b>{i.title}</b>
                  <p>{i.message}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ChartCard title="Win probability" note={latest?.summary}>
        {latest && <WinProbability match={match} prob={latest} />}
        <ProbabilityChart match={match} timeline={timeline} />
      </ChartCard>

      <div className="chart-pair">
        <ChartCard title="Momentum" note="How the match swung over by over.">
          <MomentumChart rows={q.data.momentum} innings={inningsList} />
        </ChartCard>
        <ChartCard title="Runs per over" note="Scoring rate through the innings.">
          <RunsChart rows={q.data.momentum} />
        </ChartCard>
      </div>
    </div>
  );
}
