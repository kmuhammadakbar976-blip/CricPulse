import { fmtMatchDate } from '../../lib/format.js';

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

export default function MatchInfo({ match, prediction }) {
  const rows = [
    ['Match', match.title],
    ['Series', match.tournament_name],
    ['Format', match.format],
    ['Date and time', fmtMatchDate(match.match_date)],
    ['Venue', [match.venue_name, match.venue_city, match.venue_country].filter(Boolean).join(', ')],
    ['Pitch', match.venue_pitch],
    [
      'Toss',
      match.toss_winner_name && match.toss_decision ? `${match.toss_winner_name} chose to ${match.toss_decision}` : ''
    ],
    [
      'Overs',
      match.overs_limit
        ? match.rain_reduced && match.original_overs_limit
          ? `${match.overs_limit} per side (reduced from ${match.original_overs_limit} by rain)`
          : `${match.overs_limit} per side`
        : ''
    ],
    ['Players per side', match.players_per_side],
    ['Type', cap(match.match_mode)],
    ['Result', match.status === 'completed' ? match.result_summary : ''],
    ['Cancelled', match.status === 'cancelled' ? match.cancel_reason || 'No reason given' : '']
  ].filter(([, value]) => value !== '' && value != null);

  return (
    <div className="info-grid">
      <dl className="info-list">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {prediction?.insight_summary && (
        <aside className="info-insight">
          <h3>Match insight</h3>
          <p>{prediction.insight_summary}</p>
        </aside>
      )}
    </div>
  );
}
