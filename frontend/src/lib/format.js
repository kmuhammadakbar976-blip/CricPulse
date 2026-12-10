export function fmtScore(inn) {
  if (!inn) return 'Yet to bat';
  const runs = Number(inn.total_runs ?? 0);
  const wkts = Number(inn.total_wickets ?? 0);
  return `${runs}/${wkts}`;
}

export function fmtOvers(overs) {
  if (overs === null || overs === undefined || overs === '') return '0.0';
  const n = Number(overs);
  if (Number.isNaN(n)) return String(overs);
  return n.toFixed(1);
}

export function inningsFor(match, teamId) {
  const list = Array.isArray(match?.innings) ? match.innings : [];
  if (!teamId) return [];
  return list.filter((i) => String(i.batting_team_id) === String(teamId));
}

export function teamScoreText(match, teamId) {
  const list = inningsFor(match, teamId);
  const inn = list[list.length - 1];
  if (!inn) return match?.status === 'upcoming' ? '—' : 'Yet to bat';
  return `${fmtScore(inn)} (${fmtOvers(inn.overs_decimal)} ov)`;
}

export function fmtMatchDate(dateStr) {
  if (!dateStr) return 'TBD';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function timeAgo(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function readableOn(hex) {
  if (!hex || typeof hex !== 'string') return '#ffffff';
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return '#ffffff';
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.52 ? '#08130d' : '#f4faf6';
}

export function fmtDay(dateStr) {
  if (!dateStr) return 'TBD';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}
