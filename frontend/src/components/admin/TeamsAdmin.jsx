import { api } from '../../api/endpoints.js';
import { asArray } from '../../lib/safe.js';
import TeamBadge from '../TeamBadge.jsx';
import CrudSection from './CrudSection.jsx';

const rank = (name, label) => ({ name, label, type: 'number', min: 1, max: 200, nullable: true, hint: undefined });

const FIELDS = [
  { name: 'name', label: 'Team name', type: 'text', required: true },
  { name: 'short_name', label: 'Short code', type: 'text', required: true, hint: 'Two to four letters, such as PAK. Saved in capitals.' },
  { name: 'country', label: 'Country', type: 'text', hint: 'Defaults to the team name.' },
  { name: 'primary_color', label: 'Team colour', type: 'color', default: '#0f766e' },
  rank('ranking_t20', 'T20 ranking'),
  rank('ranking_odi', 'ODI ranking'),
  rank('ranking_test', 'Test ranking'),
  { name: 'captain_name', label: 'Captain', type: 'text' },
  { name: 'coach', label: 'Coach', type: 'text' },
  { name: 'description', label: 'Description', type: 'textarea', rows: 3 }
];

const COLUMNS = [
  {
    key: 'name',
    label: 'Team',
    render: (t) => (
      <span className="admin-title">
        <TeamBadge short={t.short_name} color={t.primary_color} />
        <span>
          {t.name}
          <span className="admin-sub">{t.country}</span>
        </span>
      </span>
    )
  },
  { key: 'captain', label: 'Captain', render: (t) => t.captain_name || '-' },
  { key: 'coach', label: 'Coach', render: (t) => t.coach || '-' },
  { key: 'ranks', label: 'T20 / ODI / Test', render: (t) => [t.ranking_t20, t.ranking_odi, t.ranking_test].map((r) => r || '-').join(' / ') },
  { key: 'players', label: 'Players', render: (t) => t.player_count ?? 0 }
];

export default function TeamsAdmin() {
  return (
    <CrudSection
      title="Teams"
      blurb="Add national sides, set rankings and colours, and name captains and coaches."
      singular="Team"
      load={() => api.teams.list().then(asArray)}
      columns={COLUMNS}
      fields={FIELDS}
      create={api.teams.create}
      update={api.teams.update}
      remove={api.teams.remove}
      rowTitle={(t) => t.name}
      searchText={(t) => [t.name, t.short_name, t.country, t.captain_name].filter(Boolean).join(' ')}
      deleteWarning="Its players and matches may be removed with it."
    />
  );
}
