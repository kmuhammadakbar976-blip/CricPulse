import { fmtMatchDate, fmtOvers, fmtScore } from './format.js';

const plural = (n, word) => `${n} ${word}${Number(n) === 1 ? '' : 's'}`;

export const currentInnings = (match) => {
  const list = match?.innings || [];
  return list.find((i) => !i.is_completed) || list[list.length - 1] || null;
};

export const battingName = (inn) => inn?.batting_name || inn?.batting_team_name || inn?.batting_short || '';

// Details of a chase in progress (second innings onwards), or null.
export function chaseInfo(match) {
  const cur = currentInnings(match);
  if (!cur || !(Number(cur.target_runs) > 0)) return null;
  const target = Number(cur.target_runs);
  const need = Math.max(0, target - Number(cur.total_runs));
  const limited = ['T20', 'ODI'].includes(match.format);
  const ballsLeft = limited
    ? cur.rates?.ballsRemaining ?? Math.max(0, Number(match.overs_limit) * 6 - Number(cur.legal_balls))
    : null;
  return { target, need, ballsLeft, wicketsLeft: Math.max(0, 10 - Number(cur.total_wickets)), innings: cur };
}

// One readable sentence describing where the match stands.
export function statusLine(match) {
  switch (match.status) {
    case 'live': {
      const chase = chaseInfo(match);
      if (chase) {
        if (chase.need === 0) return `${battingName(chase.innings)} have reached the target`;
        const who = battingName(chase.innings);
        return chase.ballsLeft != null
          ? `${who} need ${plural(chase.need, 'run')} from ${plural(chase.ballsLeft, 'ball')}`
          : `${who} need ${plural(chase.need, 'run')} to win`;
      }
      const cur = currentInnings(match);
      return cur
        ? `${cur.batting_short || battingName(cur)} ${fmtScore(cur)} after ${fmtOvers(cur.overs_decimal)} overs`
        : 'Match is live';
    }
    case 'upcoming':
      return `Starts ${fmtMatchDate(match.match_date)}`;
    case 'completed':
      return match.result_summary || 'Match completed';
    case 'cancelled':
      return match.cancel_reason ? `Cancelled: ${match.cancel_reason}` : 'Match cancelled';
    default:
      return '';
  }
}

export const sortByDateAsc = (a, b) => String(a.match_date).localeCompare(String(b.match_date));
export const sortByDateDesc = (a, b) => String(b.match_date).localeCompare(String(a.match_date));

// The match that deserves the big scoreboard on the home page.
export function pickHero(matches) {
  const live = matches.filter((m) => m.status === 'live');
  if (live.length) return live.find((m) => m.is_featured) || live[0];
  const upcoming = matches.filter((m) => m.status === 'upcoming').sort(sortByDateAsc);
  if (upcoming.length) return upcoming[0];
  const done = matches.filter((m) => m.status === 'completed').sort(sortByDateDesc);
  return done[0] || matches[0] || null;
}
