import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import { api } from '../../api/endpoints.js';
import { useAsync } from '../../hooks/useAsync.js';
import { asArray, num } from '../../lib/safe.js';
import { readableOn } from '../../lib/format.js';
import { initials } from '../../lib/text.js';
import { COMPARE_ROWS, FORMATS } from '../../lib/stats.js';
import { EmptyState, ErrorState } from '../StateViews.jsx';

function PlayerPick({ id, label, players, value, other, onChange }) {
  const teams = useMemo(() => {
    const map = new Map();
    players.forEach((p) => {
      if (!map.has(p.team_id)) map.set(p.team_id, { name: p.team_name, items: [] });
      map.get(p.team_id).items.push(p);
    });
    return [...map.values()];
  }, [players]);

  return (
    <div className="fi">
      <label className="fi-label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="fi-input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose a player…</option>
        {teams.map((t) => (
          <optgroup key={t.name} label={t.name}>
            {t.items.map((p) => (
              <option key={p.id} value={p.id} disabled={String(p.id) === other}>
                {p.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

function Hero({ entry, side }) {
  const p = entry.player;
  return (
    <Link to={`/players/${p.id}`} className={`cmp-hero is-${side}`}>
      <span className="avatar cmp-avatar" style={{ background: p.team_color || 'var(--surface-2)', color: readableOn(p.team_color) }}>
        {initials(p.name)}
      </span>
      <b>{p.name}</b>
      <span>
        {p.team_name} <small>{p.role}</small>
      </span>
    </Link>
  );
}

// Share of the bar each side fills; the better side is always the longer one.
function shares(row, a, b) {
  const x = num(a);
  const y = num(b);
  if (row.better === 'low') {
    const best = Math.min(...[x, y].filter((v) => v > 0), Infinity);
    return [x > 0 ? best / x : 0, y > 0 ? best / y : 0];
  }
  const max = Math.max(x, y, 0);
  return max > 0 ? [x / max, y / max] : [0, 0];
}

function winner(row, a, b) {
  if (!row.better) return 0;
  const x = num(a);
  const y = num(b);
  if (x === y) return 0;
  if (row.better === 'low') {
    if (x === 0) return 2; // no bowling figures does not count as "best"
    if (y === 0) return 1;
    return x < y ? 1 : 2;
  }
  return x > y ? 1 : 2;
}

export default function Compare({ p1, p2, format, onChange }) {
  const playersQ = useAsync(() => api.players.list().then(asArray), []);
  const players = asArray(playersQ.data);
  const ready = p1 && p2 && p1 !== p2;
  const q = useAsync(() => (ready ? api.players.compare(p1, p2, format) : Promise.resolve(null)), [p1, p2, format]);

  const a = q.data?.player1;
  const b = q.data?.player2;
  const showBowling = a && b && (num(a.stats?.wickets_taken) > 0 || num(b.stats?.wickets_taken) > 0);
  const rows = COMPARE_ROWS.filter((r) => r.group === 'bat' || showBowling);

  const tally = useMemo(() => {
    if (!a?.stats || !b?.stats) return null;
    let w1 = 0;
    let w2 = 0;
    rows.forEach((r) => {
      if (!r.better) return;
      const w = winner(r, a.stats[r.key], b.stats[r.key]);
      if (w === 1) w1 += 1;
      if (w === 2) w2 += 1;
    });
    return { w1, w2 };
  }, [a, b, rows]);

  return (
    <section aria-label="Compare players">
      <div className="cmp-pickers">
        <PlayerPick id="cmp-p1" label="First player" players={players} value={p1} other={p2} onChange={(v) => onChange({ p1: v })} />
        <button type="button" className="icon-btn cmp-swap" aria-label="Swap players" title="Swap players" disabled={!p1 && !p2} onClick={() => onChange({ p1: p2, p2: p1 })}>
          <ArrowLeftRight size={18} />
        </button>
        <PlayerPick id="cmp-p2" label="Second player" players={players} value={p2} other={p1} onChange={(v) => onChange({ p2: v })} />
        <div className="seg" role="tablist" aria-label="Format">
          {FORMATS.map((f) => (
            <button key={f} type="button" role="tab" aria-selected={format === f} className={format === f ? 'is-on' : ''} onClick={() => onChange({ format: f })}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {playersQ.error && !playersQ.data && <ErrorState error={playersQ.error} onRetry={playersQ.reload} title="Couldn’t load players" />}
      {!ready && !playersQ.error && (
        <EmptyState title={p1 && p1 === p2 ? 'Pick two different players' : 'Pick two players to compare'}>
          Their {format} numbers will line up side by side.
        </EmptyState>
      )}
      {ready && q.loading && !q.data && <div className="skeleton" style={{ height: 360 }} aria-hidden="true" />}
      {ready && q.error && <ErrorState error={q.error} onRetry={q.error.status === 404 ? undefined : q.reload} title={q.error.status === 404 ? 'Player not found' : 'Couldn’t compare these players'} />}

      {ready && a && b && (
        <div className="cmp">
          <div className="cmp-heroes">
            <Hero entry={a} side="left" />
            <span className="cmp-vs">vs</span>
            <Hero entry={b} side="right" />
          </div>

          {!a.stats || !b.stats ? (
            <EmptyState title={`No ${format} stats for ${!a.stats ? a.player.name : b.player.name}`}>Try another format.</EmptyState>
          ) : (
            <>
              {tally && (
                <p className="cmp-summary" aria-live="polite">
                  {tally.w1 === tally.w2
                    ? `Level on ${tally.w1} measure${tally.w1 === 1 ? '' : 's'} each in ${format}.`
                    : `${tally.w1 > tally.w2 ? a.player.name : b.player.name} leads on ${Math.max(tally.w1, tally.w2)} of ${tally.w1 + tally.w2} measures in ${format}.`}
                </p>
              )}
              <table className="cmp-table">
                <caption className="sr-only">
                  {a.player.name} against {b.player.name}, {format}
                </caption>
                <thead className="sr-only">
                  <tr>
                    <th scope="col">{a.player.name}</th>
                    <th scope="col">Measure</th>
                    <th scope="col">{b.player.name}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const va = a.stats[r.key];
                    const vb = b.stats[r.key];
                    const [sa, sb] = shares(r, va, vb);
                    const w = winner(r, va, vb);
                    const fmt = r.fmt || ((v) => num(v));
                    return (
                      <tr key={r.key}>
                        <td className={`cmp-cell is-left${w === 1 ? ' is-win' : ''}`}>
                          <b className="num">{fmt(va)}</b>
                          {r.better && (
                            <span className="cmp-bar" aria-hidden="true">
                              <span style={{ width: `${sa * 100}%` }} />
                            </span>
                          )}
                        </td>
                        <th scope="row" className="cmp-label">
                          {r.label}
                        </th>
                        <td className={`cmp-cell is-right${w === 2 ? ' is-win' : ''}`}>
                          <b className="num">{fmt(vb)}</b>
                          {r.better && (
                            <span className="cmp-bar" aria-hidden="true">
                              <span style={{ width: `${sb * 100}%` }} />
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {showBowling && (
                    <tr>
                      <td className="cmp-cell is-left">
                        <b className="num">{a.stats.best_bowling || '-'}</b>
                      </td>
                      <th scope="row" className="cmp-label">
                        Best bowling
                      </th>
                      <td className="cmp-cell is-right">
                        <b className="num">{b.stats.best_bowling || '-'}</b>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </>
          )}
        </div>
      )}
    </section>
  );
}
