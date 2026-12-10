import { useEffect, useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { api } from '../../api/endpoints.js';
import { useRefData } from '../../hooks/useRefData.js';
import { asArray, num } from '../../lib/safe.js';
import { readableOn } from '../../lib/format.js';
import { initials } from '../../lib/text.js';
import CrudSection from './CrudSection.jsx';
import { FieldGrid } from './FormModal.jsx';
import { Modal } from './Modal.jsx';
import { useToast } from './Toast.jsx';

const ROLES = ['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'].map((r) => ({ value: r, label: r }));
const FORMATS = ['T20', 'ODI', 'Test'];

const STAT_FIELDS = [
  { name: 'matches_played', label: 'Matches', type: 'number', min: 0 },
  { name: 'innings_batted', label: 'Innings batted', type: 'number', min: 0 },
  { name: 'runs_scored', label: 'Runs', type: 'number', min: 0 },
  { name: 'highest_score', label: 'Highest score', type: 'number', min: 0 },
  { name: 'batting_average', label: 'Batting average', type: 'number', min: 0, step: 0.01 },
  { name: 'strike_rate', label: 'Strike rate', type: 'number', min: 0, step: 0.01 },
  { name: 'centuries', label: 'Hundreds', type: 'number', min: 0 },
  { name: 'fifties', label: 'Fifties', type: 'number', min: 0 },
  { name: 'wickets_taken', label: 'Wickets', type: 'number', min: 0 },
  { name: 'best_bowling', label: 'Best bowling', type: 'text', placeholder: '5/23' },
  { name: 'bowling_average', label: 'Bowling average', type: 'number', min: 0, step: 0.01 },
  { name: 'economy_rate', label: 'Economy', type: 'number', min: 0, step: 0.01 }
];

const statValues = (row) =>
  Object.fromEntries(STAT_FIELDS.map((f) => [f.name, row && row[f.name] != null ? String(row[f.name]) : f.type === 'text' ? '0/0' : '0']));

function StatsDialog({ player, onClose, onSaved }) {
  const { notify } = useToast();
  const [format, setFormat] = useState('T20');
  const [rows, setRows] = useState(null);
  const [values, setValues] = useState(() => statValues(null));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api.players
      .get(player.id)
      .then((d) => alive && setRows(asArray(d.stats)))
      .catch((e) => alive && (setRows([]), setError(e.message)));
    return () => {
      alive = false;
    };
  }, [player.id]);

  // Load the saved numbers for the chosen format
  useEffect(() => {
    if (rows) setValues(statValues(rows.find((r) => r.format === format)));
  }, [rows, format]);

  const save = async (e) => {
    e.preventDefault();
    const body = { format };
    for (const f of STAT_FIELDS) {
      const v = values[f.name];
      if (f.type === 'number') {
        const n = v === '' ? 0 : Number(v);
        if (!Number.isFinite(n) || n < 0) return setError(`${f.label} must be a number, zero or more.`);
        body[f.name] = n;
      } else {
        body[f.name] = v.trim() || '0/0';
      }
    }
    setBusy(true);
    setError('');
    try {
      await api.players.updateStats(player.id, body);
      notify(`${player.name}: ${format} stats saved.`);
      onSaved();
      setRows((prev) => asArray(prev).filter((r) => r.format !== format).concat({ ...body }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`${player.name}: career stats`}
      wide
      busy={busy}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Close
          </button>
          <button type="submit" form="stats-form" className="btn btn-primary" disabled={busy || !rows}>
            {busy ? 'Saving…' : `Save ${format} stats`}
          </button>
        </>
      }
    >
      <div className="chip-row compact" role="tablist" aria-label="Format">
        {FORMATS.map((f) => (
          <button key={f} type="button" role="tab" aria-selected={format === f} className={`chip${format === f ? ' is-on' : ''}`} onClick={() => setFormat(f)}>
            {f}
          </button>
        ))}
      </div>
      <form id="stats-form" className="fi-grid" onSubmit={save} noValidate>
        <FieldGrid fields={STAT_FIELDS} values={values} onChange={(name, v) => { setValues((p) => ({ ...p, [name]: v })); setError(''); }} />
        {error && (
          <p className="form-error fi-wide" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

export default function PlayersAdmin() {
  const refs = useRefData();
  const [statsFor, setStatsFor] = useState(null);

  const fields = useMemo(
    () => [
      { name: 'team_id', label: 'Team', type: 'select', required: true, options: refs.teams.map((t) => ({ value: t.id, label: t.name })) },
      { name: 'name', label: 'Full name', type: 'text', required: true },
      { name: 'role', label: 'Role', type: 'select', required: true, options: ROLES, default: 'Batsman' },
      { name: 'jersey_number', label: 'Jersey number', type: 'number', min: 0, max: 999, nullable: true },
      {
        name: 'batting_style',
        label: 'Batting style',
        type: 'select',
        required: true,
        default: 'Right-handed',
        options: [
          { value: 'Right-handed', label: 'Right-handed' },
          { value: 'Left-handed', label: 'Left-handed' }
        ]
      },
      { name: 'bowling_style', label: 'Bowling style', type: 'text', default: 'None', placeholder: 'Right-arm fast', hint: 'Use None for players who do not bowl.' },
      { name: 'short_name', label: 'Short name', type: 'text', hint: 'Defaults to the surname.' },
      { name: 'nationality', label: 'Nationality', type: 'text', hint: 'Defaults to the team’s country.' },
      { name: 'bio', label: 'Bio', type: 'textarea', rows: 3 }
    ],
    [refs.teams]
  );

  const columns = [
    {
      key: 'name',
      label: 'Player',
      render: (p) => (
        <span className="admin-title">
          <span className="avatar" style={{ width: 34, height: 34, fontSize: 12, background: p.team_color || 'var(--surface-2)', color: readableOn(p.team_color) }}>
            {initials(p.name)}
          </span>
          <span>
            {p.name}
            <span className="admin-sub">{p.batting_style}</span>
          </span>
        </span>
      )
    },
    { key: 'team', label: 'Team', render: (p) => p.team_short || p.team_name },
    { key: 'role', label: 'Role', render: (p) => p.role },
    { key: 'jersey', label: 'Jersey', render: (p) => (p.jersey_number == null ? '-' : `#${num(p.jersey_number)}`) }
  ];

  return (
    <>
      <CrudSection
        title="Players"
        blurb="Add players to a team, update their details, and edit career statistics by format."
        singular="Player"
        load={() => api.players.list().then(asArray)}
        columns={columns}
        fields={fields}
        create={api.players.create}
        update={api.players.update}
        remove={api.players.remove}
        rowTitle={(p) => p.name}
        searchText={(p) => [p.name, p.team_name, p.role].filter(Boolean).join(' ')}
        deleteWarning="Their statistics are removed too."
        extraActions={(p) => (
          <button type="button" className="btn btn-sm" onClick={() => setStatsFor(p)} aria-label={`Stats for ${p.name}`}>
            <BarChart3 size={14} aria-hidden="true" />
            Stats
          </button>
        )}
      />
      {statsFor && <StatsDialog player={statsFor} onClose={() => setStatsFor(null)} onSaved={() => {}} />}
    </>
  );
}
