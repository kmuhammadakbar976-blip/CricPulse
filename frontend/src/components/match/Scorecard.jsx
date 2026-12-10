import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fmtOvers, fmtScore } from '../../lib/format.js';
import { ordinal } from '../../lib/text.js';
import { asArray, num } from '../../lib/safe.js';
import { EmptyState } from '../StateViews.jsx';

function BattingTable({ rows }) {
  if (!rows.length) return <p className="sc-empty">No batting details recorded yet.</p>;
  return (
    <div className="table-scroll">
      <table className="tbl">
        <thead>
          <tr>
            <th scope="col">Batter</th>
            <th scope="col">R</th>
            <th scope="col">B</th>
            <th scope="col">4s</th>
            <th scope="col">6s</th>
            <th scope="col">SR</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => {
            const notOut = !b.is_out;
            return (
              <tr key={b.id}>
                <td>
                  <Link to={`/players/${b.player_id}`} className={`sc-name${notOut ? ' is-notout' : ''}`}>
                    {b.player_name}
                    {num(b.is_on_strike) === 1 && notOut ? '*' : ''}
                  </Link>
                  <span className="sc-dismissal">{b.dismissal_text || (notOut ? 'not out' : '')}</span>
                </td>
                <td className="num strong">{b.runs}</td>
                <td className="num">{b.balls_faced}</td>
                <td className="num">{b.fours}</td>
                <td className="num">{b.sixes}</td>
                <td className="num">{num(b.strike_rate).toFixed(2)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function BowlingTable({ rows }) {
  if (!rows.length) return <p className="sc-empty">No bowling figures recorded yet.</p>;
  return (
    <div className="table-scroll">
      <table className="tbl">
        <thead>
          <tr>
            <th scope="col">Bowler</th>
            <th scope="col">O</th>
            <th scope="col">M</th>
            <th scope="col">R</th>
            <th scope="col">W</th>
            <th scope="col">Econ</th>
            <th scope="col">Wd</th>
            <th scope="col">Nb</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.id}>
              <td>
                <Link to={`/players/${b.player_id}`} className="sc-name">
                  {b.player_name}
                </Link>
              </td>
              <td className="num">{fmtOvers(b.overs_decimal)}</td>
              <td className="num">{b.maidens}</td>
              <td className="num">{b.runs_conceded}</td>
              <td className="num strong">{b.wickets}</td>
              <td className="num">{num(b.economy_rate).toFixed(2)}</td>
              <td className="num">{b.wides}</td>
              <td className="num">{b.noballs}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Partnerships({ rows }) {
  if (!rows.length) return null;
  return (
    <section className="sc-block" aria-labelledby="partnerships-h">
      <h3 id="partnerships-h">Partnerships</h3>
      <ul className="part-list">
        {rows.map((p) => {
          const total = num(p.batsman1_runs) + num(p.batsman2_runs) || 1;
          return (
            <li key={p.id} className="part-row">
              <div className="part-head">
                <span>
                  {ordinal(p.wicket_number)} wicket{num(p.is_active) === 1 ? ' (not out)' : ''}
                </span>
                <b className="num">
                  {p.runs} <small>({p.balls} balls)</small>
                </b>
              </div>
              <div className="part-bar" aria-hidden="true">
                <span style={{ width: `${(num(p.batsman1_runs) / total) * 100}%` }} />
                <span className="b2" style={{ width: `${(num(p.batsman2_runs) / total) * 100}%` }} />
              </div>
              <div className="part-names">
                <span>
                  {p.batsman1_name} <b className="num">{p.batsman1_runs}</b>
                </span>
                <span>
                  <b className="num">{p.batsman2_runs}</b> {p.batsman2_name}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function Scorecard({ innings, squads }) {
  const list = asArray(innings);
  const defaultIndex = Math.max(
    0,
    list.findIndex((i) => !i.is_completed)
  );
  const [index, setIndex] = useState(defaultIndex === -1 ? list.length - 1 : defaultIndex);

  // If innings arrive after the page loads (a match that was about to start), jump to the newest.
  useEffect(() => {
    setIndex((i) => (i >= list.length ? Math.max(0, list.length - 1) : i));
  }, [list.length]);

  if (!list.length) {
    return (
      <EmptyState title="Scorecard not available yet">
        The scorecard appears here once the first ball is bowled.
      </EmptyState>
    );
  }

  const inn = list[Math.min(index, list.length - 1)];
  const batting = asArray(inn.batting);
  const bowling = asArray(inn.bowling);
  const fow = asArray(inn.fallOfWickets);
  const partnerships = asArray(inn.partnerships);

  const extrasTotal = num(inn.extras_wides) + num(inn.extras_noballs) + num(inn.extras_byes) + num(inn.extras_legbyes);
  const battedIds = new Set(batting.map((b) => b.player_id));
  const didNotBat = asArray(squads).filter(
    (s) => Number(s.team_id) === Number(inn.batting_team_id) && num(s.is_playing_xi) === 1 && !battedIds.has(s.player_id)
  );
  const rates = inn.rates || {};

  return (
    <div className="sc">
      {list.length > 1 && (
        <div className="chip-row" role="tablist" aria-label="Innings">
          {list.map((i, n) => (
            <button
              key={i.id}
              type="button"
              role="tab"
              aria-selected={n === index}
              className={`chip${n === index ? ' is-on' : ''}`}
              onClick={() => setIndex(n)}
            >
              {i.batting_short || i.batting_team_name}
              <span className="chip-count num">{fmtScore(i)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="sc-title">
        <h2>
          {inn.batting_team_name} <span>{ordinal(inn.innings_number)} innings</span>
        </h2>
        <div className="sc-total num">
          <b>{fmtScore(inn)}</b>
          <small>
            {fmtOvers(inn.overs_decimal)} overs
            {rates.crr != null ? `, RR ${num(rates.crr).toFixed(2)}` : ''}
          </small>
        </div>
      </div>

      <section className="sc-block" aria-labelledby="batting-h">
        <h3 id="batting-h">Batting</h3>
        <BattingTable rows={batting} />

        <dl className="sc-sums">
          <div>
            <dt>Extras</dt>
            <dd className="num">
              {extrasTotal}{' '}
              <small>
                (b {num(inn.extras_byes)}, lb {num(inn.extras_legbyes)}, w {num(inn.extras_wides)}, nb{' '}
                {num(inn.extras_noballs)})
              </small>
            </dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd className="num strong">
              {fmtScore(inn)} <small>({fmtOvers(inn.overs_decimal)} overs)</small>
            </dd>
          </div>
        </dl>

        {didNotBat.length > 0 && (
          <p className="sc-dnb">
            <b>Did not bat:</b> {didNotBat.map((s) => s.player_name).join(', ')}
          </p>
        )}
      </section>

      {fow.length > 0 && (
        <section className="sc-block" aria-labelledby="fow-h">
          <h3 id="fow-h">Fall of wickets</h3>
          <ol className="fow">
            {fow.map((f, n) => (
              <li key={n}>
                <b className="num">
                  {f.total_wickets_after}-{f.total_runs_after}
                </b>{' '}
                {f.dismissed_player_name}{' '}
                <small className="num">
                  ({f.over_number}.{f.ball_number} ov)
                </small>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="sc-block" aria-labelledby="bowling-h">
        <h3 id="bowling-h">Bowling</h3>
        <BowlingTable rows={bowling} />
      </section>

      <Partnerships rows={partnerships} />
    </div>
  );
}
