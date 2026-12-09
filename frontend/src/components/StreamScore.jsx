import { Link } from 'react-router-dom';
import { asArray } from '../lib/safe.js';
import { statusLine } from '../lib/match.js';
import { fmtOvers, fmtScore, inningsFor } from '../lib/format.js';
import TeamBadge from './TeamBadge.jsx';

// Live score and the latest commentary for the match being streamed.
export default function StreamScore({ details }) {
  if (!details) return null;
  const match = { ...details.match, innings: asArray(details.innings) };
  const latest = asArray(details.commentary).slice(0, 4);

  return (
    <section className="panel stream-score" aria-label="Live match centre">
      <div className="stream-score-rows">
        {[1, 2].map((side) => {
          const id = match[`team${side}_id`];
          const list = inningsFor(match, id);
          const last = list[list.length - 1];
          return (
            <div key={side} className="stream-score-row">
              <TeamBadge short={match[`team${side}_short`]} color={match[`team${side}_color`]} />
              <span className="stream-score-name">{match[`team${side}_name`]}</span>
              <span className="num stream-score-runs">
                {list.length ? list.map(fmtScore).join(' & ') : <small>Yet to bat</small>}
                {last && !last.is_completed && <small> {fmtOvers(last.overs_decimal)} ov</small>}
              </span>
            </div>
          );
        })}
      </div>
      <p className="stream-score-line">{statusLine(match)}</p>

      {latest.length > 0 && (
        <ol className="stream-comm">
          {latest.map((c) => (
            <li key={c.id} className={`is-${c.event_type || 'normal'}`}>
              <b className="num">{c.over_label}</b>
              <span>{c.commentary_text}</span>
            </li>
          ))}
        </ol>
      )}
      <Link to={`/match/${match.id}`} className="btn">
        Full scorecard
      </Link>
    </section>
  );
}
