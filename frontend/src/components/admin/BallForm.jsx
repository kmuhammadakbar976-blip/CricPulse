import { useEffect, useMemo, useState } from 'react';
import { Check, Circle } from 'lucide-react';
import { api } from '../../api/endpoints.js';
import { asArray, num } from '../../lib/safe.js';
import { useToast } from './Toast.jsx';

const RUNS = [0, 1, 2, 3, 4, 5, 6];
const EXTRAS = [
  { key: 'none', label: 'None' },
  { key: 'wide', label: 'Wide' },
  { key: 'noball', label: 'No ball' },
  { key: 'bye', label: 'Bye' },
  { key: 'legbye', label: 'Leg bye' }
];
const WICKETS = [
  { key: 'bowled', label: 'Bowled' },
  { key: 'caught', label: 'Caught' },
  { key: 'lbw', label: 'LBW' },
  { key: 'runout', label: 'Run out' },
  { key: 'stumped', label: 'Stumped' },
  { key: 'hitwicket', label: 'Hit wicket' }
];

const blank = { runs: 0, extraType: 'none', extraRuns: '1', wicket: false, wicketType: 'caught', dismissed: 'striker', fielder: '', commentary: '' };

// Records one delivery. `batters` and `bowlers` are lists of { player_id, player_name }.
export default function BallForm({ matchId, innings, batters, bowlers, fielders, onRecorded }) {
  const { notify } = useToast();
  const [striker, setStriker] = useState('');
  const [nonStriker, setNonStriker] = useState('');
  const [bowler, setBowler] = useState('');
  const [ball, setBall] = useState(blank);
  const [busy, setBusy] = useState(false);

  const set = (patch) => setBall((b) => ({ ...b, ...patch }));

  // Pre-fill the two batters at the crease whenever a new innings begins
  const inningsId = innings?.id ?? null;
  const atCrease = useMemo(() => asArray(innings?.batting).filter((b) => !b.is_out), [innings]);
  useEffect(() => {
    const on = atCrease.find((b) => num(b.is_on_strike) === 1) || atCrease[0];
    const other = atCrease.find((b) => b !== on);
    setStriker(on ? String(on.player_id) : '');
    setNonStriker(other ? String(other.player_id) : '');
    setBowler('');
    setBall(blank);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inningsId, matchId]);

  const isBatOnly = ball.extraType === 'none' || ball.extraType === 'noball';
  const runsOffBat = isBatOnly ? ball.runs : 0;
  const extraRuns = ball.extraType === 'none' ? 0 : Math.max(0, num(ball.extraRuns, ball.extraType === 'wide' || ball.extraType === 'noball' ? 1 : 0));
  const legal = ball.extraType !== 'wide' && ball.extraType !== 'noball';
  const totalThisBall = runsOffBat + extraRuns;

  const submit = async (e) => {
    e.preventDefault();
    if (!striker || !bowler) return notify('Choose the striker and the bowler first.', 'error');
    if (nonStriker && striker === nonStriker) return notify('The striker and non-striker must be different players.', 'error');

    const body = {
      batsman_id: Number(striker),
      bowler_id: Number(bowler),
      runs_batsman: runsOffBat,
      extra_type: ball.extraType,
      is_wicket: ball.wicket
    };
    if (innings?.id) body.innings_id = innings.id;
    if (nonStriker) body.non_striker_id = Number(nonStriker);
    if (ball.extraType !== 'none') body.extras = extraRuns;
    if (ball.wicket) {
      body.wicket_type = ball.wicketType;
      const dismissedId = ball.dismissed === 'nonStriker' && nonStriker ? nonStriker : striker;
      body.dismissed_player_id = Number(dismissedId);
      if (ball.fielder) body.fielder_id = Number(ball.fielder);
    }
    if (ball.commentary.trim()) body.commentary_text = ball.commentary.trim();

    setBusy(true);
    try {
      await api.matches.recordBall(matchId, body);
      notify(ball.wicket ? 'Wicket recorded.' : `${totalThisBall} run${totalThisBall === 1 ? '' : 's'} recorded.`);

      // Move the batters round the way the game would
      let s = striker;
      let n = nonStriker;
      if (ball.wicket) {
        const out = ball.dismissed === 'nonStriker' && nonStriker ? nonStriker : striker;
        if (out === s) s = '';
        else n = '';
      }
      const ran = ball.extraType === 'wide' || ball.extraType === 'noball' ? runsOffBat : runsOffBat + extraRuns;
      if (ran % 2 === 1) [s, n] = [n, s];
      const legalAfter = num(innings?.legal_balls) + (legal ? 1 : 0);
      const overEnded = legal && legalAfter > 0 && legalAfter % 6 === 0;
      if (overEnded) {
        [s, n] = [n, s];
        setBowler('');
      }
      setStriker(s);
      setNonStriker(n);
      setBall(blank);
      onRecorded?.();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const batterOptions = (exclude) =>
    batters.filter((p) => String(p.player_id) !== exclude).map((p) => (
      <option key={p.player_id} value={p.player_id}>
        {p.player_name}
      </option>
    ));

  return (
    <form className="ballform" onSubmit={submit}>
      <div className="bf-row three">
        <div className="fi">
          <label className="fi-label" htmlFor="bf-striker">
            Striker
          </label>
          <select id="bf-striker" className="fi-input" value={striker} onChange={(e) => setStriker(e.target.value)}>
            <option value="">Choose batter…</option>
            {batterOptions(nonStriker)}
          </select>
        </div>
        <div className="fi">
          <label className="fi-label" htmlFor="bf-non">
            Non-striker
          </label>
          <select id="bf-non" className="fi-input" value={nonStriker} onChange={(e) => setNonStriker(e.target.value)}>
            <option value="">Choose batter…</option>
            {batterOptions(striker)}
          </select>
        </div>
        <div className="fi">
          <label className="fi-label" htmlFor="bf-bowler">
            Bowler
          </label>
          <select id="bf-bowler" className="fi-input" value={bowler} onChange={(e) => setBowler(e.target.value)}>
            <option value="">Choose bowler…</option>
            {bowlers.map((p) => (
              <option key={p.player_id} value={p.player_id}>
                {p.player_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="bf-group">
        <legend>{isBatOnly ? 'Runs off the bat' : 'Runs'}</legend>
        {isBatOnly ? (
          <div className="run-pad" role="radiogroup" aria-label="Runs off the bat">
            {RUNS.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={ball.runs === r}
                className={`run-btn${ball.runs === r ? ' is-on' : ''}${r === 4 ? ' is-four' : ''}${r === 6 ? ' is-six' : ''}`}
                onClick={() => set({ runs: r })}
              >
                <span className="num">{r}</span>
                {r === 0 && <small>dot</small>}
                {r === 4 && <small>four</small>}
                {r === 6 && <small>six</small>}
              </button>
            ))}
          </div>
        ) : (
          <p className="bf-note">Runs go to extras for a {ball.extraType === 'wide' ? 'wide' : ball.extraType === 'bye' ? 'bye' : 'leg bye'}. Set them below.</p>
        )}
      </fieldset>

      <fieldset className="bf-group">
        <legend>Extras</legend>
        <div className="chip-row compact" role="radiogroup" aria-label="Extra type">
          {EXTRAS.map((x) => (
            <button
              key={x.key}
              type="button"
              role="radio"
              aria-checked={ball.extraType === x.key}
              className={`chip${ball.extraType === x.key ? ' is-on' : ''}`}
              onClick={() => set({ extraType: x.key, extraRuns: x.key === 'wide' || x.key === 'noball' ? '1' : '1' })}
            >
              {x.label}
            </button>
          ))}
          {ball.extraType !== 'none' && (
            <label className="bf-inline">
              <span>Extra runs</span>
              <input className="fi-input" type="number" min="0" max="12" value={ball.extraRuns} onChange={(e) => set({ extraRuns: e.target.value })} />
            </label>
          )}
        </div>
      </fieldset>

      <fieldset className="bf-group">
        <legend>Wicket</legend>
        <label className="fi-check">
          <input type="checkbox" checked={ball.wicket} onChange={(e) => set({ wicket: e.target.checked })} />
          <span>A wicket fell on this ball</span>
        </label>
        {ball.wicket && (
          <div className="bf-row three">
            <div className="fi">
              <label className="fi-label" htmlFor="bf-wtype">
                How out
              </label>
              <select id="bf-wtype" className="fi-input" value={ball.wicketType} onChange={(e) => set({ wicketType: e.target.value })}>
                {WICKETS.map((w) => (
                  <option key={w.key} value={w.key}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="fi">
              <label className="fi-label" htmlFor="bf-out">
                Who is out
              </label>
              <select id="bf-out" className="fi-input" value={ball.dismissed} onChange={(e) => set({ dismissed: e.target.value })}>
                <option value="striker">Striker</option>
                <option value="nonStriker" disabled={!nonStriker}>
                  Non-striker
                </option>
              </select>
            </div>
            <div className="fi">
              <label className="fi-label" htmlFor="bf-fielder">
                Fielder (optional)
              </label>
              <select id="bf-fielder" className="fi-input" value={ball.fielder} onChange={(e) => set({ fielder: e.target.value })}>
                <option value="">None</option>
                {fielders.map((p) => (
                  <option key={p.player_id} value={p.player_id}>
                    {p.player_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </fieldset>

      <div className="fi">
        <label className="fi-label" htmlFor="bf-comm">
          Commentary (optional)
        </label>
        <input id="bf-comm" className="fi-input" value={ball.commentary} placeholder="Leave blank to write it automatically" onChange={(e) => set({ commentary: e.target.value })} />
      </div>

      <div className="bf-submit">
        <p className="bf-summary" aria-live="polite">
          <Circle size={10} aria-hidden="true" />
          <span>
            {totalThisBall} run{totalThisBall === 1 ? '' : 's'}
            {ball.extraType !== 'none' ? `, ${EXTRAS.find((x) => x.key === ball.extraType).label.toLowerCase()}` : ''}
            {ball.wicket ? ', wicket' : ''}
            {legal ? '' : ', does not count as a ball'}
          </span>
        </p>
        <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
          <Check size={18} aria-hidden="true" />
          {busy ? 'Recording…' : 'Record ball'}
        </button>
      </div>
    </form>
  );
}
