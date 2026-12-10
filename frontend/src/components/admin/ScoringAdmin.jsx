import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Ban, ExternalLink, MessageSquarePlus, SkipForward } from 'lucide-react';
import { api } from '../../api/endpoints.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { useMatchLive } from '../../hooks/useMatchLive.js';
import { asArray, num } from '../../lib/safe.js';
import { fmtOvers, fmtScore, inningsFor } from '../../lib/format.js';
import { statusLine } from '../../lib/match.js';
import TeamBadge from '../TeamBadge.jsx';
import { StatusBadge } from '../MatchCard.jsx';
import { EmptyState, ErrorState } from '../StateViews.jsx';
import BallForm from './BallForm.jsx';
import CancelDialog from './CancelDialog.jsx';
import { useToast } from './Toast.jsx';
import '../../styles/scoring.css';

// Which team bats first, mirroring the server's rule (toss, otherwise team 1)
function firstBattingTeam(match) {
  if (match.toss_winner_id && match.toss_decision === 'bat') return Number(match.toss_winner_id);
  if (match.toss_winner_id && match.toss_decision === 'bowl') {
    return Number(match.toss_winner_id) === Number(match.team1_id) ? Number(match.team2_id) : Number(match.team1_id);
  }
  return Number(match.team1_id);
}

function Scorer({ matchId }) {
  const { notify } = useToast();
  const { data, loading, error, reload } = useMatchLive(matchId);
  const [cancelling, setCancelling] = useState(false);
  const [nextBat, setNextBat] = useState('');
  const [note, setNote] = useState({ text: '', type: 'normal' });
  const [busy, setBusy] = useState(false);

  const details = data?.details;
  const match = details?.match;
  const innings = asArray(details?.innings);
  const squads = asArray(details?.squads);
  const current = innings.find((i) => !i.is_completed) || null;

  const battingId = current ? Number(current.batting_team_id) : match ? firstBattingTeam(match) : 0;
  const bowlingId = match ? (battingId === Number(match.team1_id) ? Number(match.team2_id) : Number(match.team1_id)) : 0;

  const squadOf = (teamId) => {
    const all = squads.filter((s) => Number(s.team_id) === teamId);
    const xi = all.filter((s) => num(s.is_playing_xi) === 1);
    return xi.length ? xi : all;
  };
  const outIds = useMemo(() => new Set(asArray(current?.batting).filter((b) => b.is_out).map((b) => b.player_id)), [current]);
  const batters = squadOf(battingId).filter((p) => !outIds.has(p.player_id));
  const bowlers = squadOf(bowlingId);
  const fielders = squadOf(bowlingId);

  if (loading && !data) return <div className="skeleton" style={{ height: 420 }} aria-hidden="true" />;
  if (error && !data) {
    return <ErrorState error={error} onRetry={error.status === 404 ? undefined : reload} title={error.status === 404 ? 'Match not found' : 'Couldn’t load this match'} />;
  }

  const closed = match.status === 'completed' || match.status === 'cancelled';
  const m = { ...match, innings };
  const overText = current ? `${Math.floor(num(current.legal_balls) / 6)}.${num(current.legal_balls) % 6}` : '0.0';
  const needsInnings = !closed && innings.length > 0 && !current;
  const latest = asArray(details.commentary).slice(0, 5);
  const crease = asArray(current?.batting).filter((b) => !b.is_out);

  const startInnings = async () => {
    setBusy(true);
    try {
      await api.matches.startInnings(matchId, nextBat ? { batting_team_id: Number(nextBat) } : {});
      notify('Next innings started.');
      reload({ silent: true });
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const addNote = async (e) => {
    e.preventDefault();
    if (!note.text.trim()) return;
    setBusy(true);
    try {
      await api.matches.addCommentary(matchId, {
        commentary_text: note.text.trim(),
        event_type: note.type,
        over_label: overText,
        innings_id: current?.id ?? null
      });
      notify('Commentary added.');
      setNote({ text: '', type: 'normal' });
      reload({ silent: true });
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="scorer">
      <div className="scorer-main">
        {closed ? (
          <EmptyState title={match.status === 'cancelled' ? 'This match was cancelled' : 'This match is complete'}>
            {match.status === 'completed' ? match.result_summary : match.cancel_reason} Scoring is closed.{' '}
            <Link to={`/match/${match.id}`} className="inline-link">
              Open the scorecard
            </Link>
          </EmptyState>
        ) : needsInnings ? (
          <div className="state-box">
            <SkipForward size={28} aria-hidden="true" />
            <h3>Innings complete</h3>
            <p>Start the next innings to keep scoring.</p>
            <div className="bf-inline-row">
              <label className="fi-label" htmlFor="next-bat">
                Batting team
              </label>
              <select id="next-bat" className="fi-input" value={nextBat} onChange={(e) => setNextBat(e.target.value)}>
                <option value="">Automatic</option>
                <option value={match.team1_id}>{match.team1_name}</option>
                <option value={match.team2_id}>{match.team2_name}</option>
              </select>
            </div>
            <button type="button" className="btn btn-primary" onClick={startInnings} disabled={busy}>
              Start next innings
            </button>
          </div>
        ) : (
          <>
            <div className="bf-context">
              <span>
                <b>{current ? `${current.batting_name || current.batting_team_name || ''} batting` : 'Ready to start'}</b>
                {current ? ` (innings ${current.innings_number})` : ''}
              </span>
              <span className="num">Over {overText}</span>
            </div>
            <BallForm
              matchId={matchId}
              innings={current}
              batters={batters}
              bowlers={bowlers}
              fielders={fielders}
              onRecorded={() => reload({ silent: true })}
            />
          </>
        )}
      </div>

      <aside className="scorer-side" aria-label="Match status">
        <section className="panel score-mini">
          <div className="score-mini-top">
            <StatusBadge status={match.status} />
            <span className="badge">{match.format}</span>
            <Link to={`/match/${match.id}`} className="score-mini-link" target="_blank" rel="noreferrer">
              Public view <ExternalLink size={13} aria-hidden="true" />
            </Link>
          </div>
          {[1, 2].map((side) => {
            const id = match[`team${side}_id`];
            const list = inningsFor(m, id);
            const last = list[list.length - 1];
            return (
              <div key={side} className="score-mini-row">
                <TeamBadge short={match[`team${side}_short`]} color={match[`team${side}_color`]} />
                <span className="score-mini-name">{match[`team${side}_name`]}</span>
                <span className="num score-mini-runs">
                  {list.length ? list.map(fmtScore).join(' & ') : <small>Yet to bat</small>}
                  {last && !last.is_completed && <small> {fmtOvers(last.overs_decimal)} ov</small>}
                </span>
              </div>
            );
          })}
          <p className="score-mini-line">{statusLine(m)}</p>
        </section>

        {crease.length > 0 && (
          <section className="panel">
            <h3 className="mini-title">At the crease</h3>
            <ul className="crease">
              {crease.map((b) => (
                <li key={b.id}>
                  <span>
                    {b.player_name}
                    {num(b.is_on_strike) === 1 ? '*' : ''}
                  </span>
                  <b className="num">
                    {b.runs} <small>({b.balls_faced})</small>
                  </b>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="panel">
          <h3 className="mini-title">Latest commentary</h3>
          {latest.length === 0 ? (
            <p className="sc-empty">Nothing yet.</p>
          ) : (
            <ol className="stream-comm">
              {latest.map((c) => (
                <li key={c.id} className={`is-${c.event_type || 'normal'}`}>
                  <b className="num">{c.over_label}</b>
                  <span>{c.commentary_text}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        {!closed && (
          <>
            <form className="panel note-form" onSubmit={addNote}>
              <h3 className="mini-title">Add a commentary note</h3>
              <label className="sr-only" htmlFor="note-text">
                Commentary
              </label>
              <textarea id="note-text" className="fi-input" rows={3} value={note.text} placeholder="Drinks break, milestone, rain delay…" onChange={(e) => setNote({ ...note, text: e.target.value })} />
              <div className="note-row">
                <label className="sr-only" htmlFor="note-type">
                  Type
                </label>
                <select id="note-type" className="fi-input" value={note.type} onChange={(e) => setNote({ ...note, type: e.target.value })}>
                  <option value="normal">Note</option>
                  <option value="milestone">Milestone</option>
                  <option value="status">Status update</option>
                </select>
                <button type="submit" className="btn" disabled={busy || !note.text.trim()}>
                  <MessageSquarePlus size={15} aria-hidden="true" />
                  Post
                </button>
              </div>
            </form>

            <button type="button" className="btn btn-ghost-danger btn-block" onClick={() => setCancelling(true)}>
              <Ban size={15} aria-hidden="true" />
              Cancel this match
            </button>
          </>
        )}
      </aside>

      {cancelling && (
        <CancelDialog
          match={match}
          onClose={() => setCancelling(false)}
          onDone={() => {
            notify('Match cancelled.');
            setCancelling(false);
            reload({ silent: true });
          }}
        />
      )}
    </div>
  );
}

export default function ScoringAdmin() {
  const [params, setParams] = useSearchParams();
  const matchId = params.get('match') || '';
  const listQ = useAsync(() => api.matches.list(), []);
  useLiveRefresh(() => listQ.reload({ silent: true }));

  const all = asArray(listQ.data);
  const options = all.filter((m) => m.status === 'live' || m.status === 'upcoming' || String(m.id) === matchId);

  const choose = (id) =>
    setParams(
      () => {
        const next = new URLSearchParams();
        next.set('section', 'scoring');
        if (id) next.set('match', id);
        return next;
      },
      { replace: true }
    );

  return (
    <section aria-labelledby="scoring-h">
      <div className="panel-bar">
        <div>
          <h2 id="scoring-h">Live scoring</h2>
          <p>Record every ball. Fans see the score, commentary and win chances update instantly.</p>
        </div>
        <div className="fi match-pick">
          <label className="fi-label" htmlFor="score-match">
            Match
          </label>
          <select id="score-match" className="fi-input" value={matchId} onChange={(e) => choose(e.target.value)}>
            <option value="">Choose a match…</option>
            {options.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {listQ.error && !listQ.data && <ErrorState error={listQ.error} onRetry={listQ.reload} title="Couldn’t load matches" />}
      {!matchId && !listQ.error && (
        <EmptyState title="Pick a match to score">Choose a live or upcoming match above, or use “Score” on the Matches tab.</EmptyState>
      )}
      {matchId && <Scorer key={matchId} matchId={matchId} />}
    </section>
  );
}
