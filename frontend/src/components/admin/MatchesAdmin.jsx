import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, Pencil, Play, Plus, Star, Target, Trash2 } from 'lucide-react';
import { api } from '../../api/endpoints.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { useRefData } from '../../hooks/useRefData.js';
import { asArray } from '../../lib/safe.js';
import { fmtMatchDate } from '../../lib/format.js';
import { StatusBadge } from '../MatchCard.jsx';
import { EmptyState, ErrorState } from '../StateViews.jsx';
import FormModal from './FormModal.jsx';
import { ConfirmDialog } from './Modal.jsx';
import CancelDialog from './CancelDialog.jsx';
import { nowLocalInput } from './forms.js';
import { useToast } from './Toast.jsx';

const FORMATS = ['T20', 'ODI', 'Test', 'Village'].map((f) => ({ value: f, label: f }));

// Field list for the create and edit forms. A function, so the toss options follow the chosen teams.
const matchFields = (refs, mode) => (values) => {
  const teamOptions = refs.teams.map((t) => ({ value: t.id, label: t.name }));
  const inMatch = refs.teams.filter((t) => [values.team1_id, values.team2_id].includes(String(t.id)));
  const editing = mode === 'edit';

  return [
    { name: 'team1_id', label: 'Team 1', type: 'select', options: teamOptions, required: true, createOnly: true },
    { name: 'team2_id', label: 'Team 2', type: 'select', options: teamOptions, required: true, createOnly: true },
    {
      name: 'title',
      label: 'Title',
      type: 'text',
      required: editing,
      wide: true,
      hint: editing ? undefined : 'Leave blank to generate one from the team names and format.'
    },
    { name: 'format', label: 'Format', type: 'select', options: FORMATS, required: true, default: 'T20' },
    { name: 'overs_limit', label: 'Overs per side', type: 'number', min: 1, max: 200, hint: 'Blank uses the default for the format.' },
    {
      name: 'tournament_id',
      label: 'Tournament',
      type: 'select',
      options: refs.tournaments.map((t) => ({ value: t.id, label: t.short_name || t.name })),
      nullable: true
    },
    {
      name: 'venue_id',
      label: 'Venue',
      type: 'select',
      options: refs.venues.map((v) => ({ value: v.id, label: `${v.name}, ${v.city}` })),
      nullable: true
    },
    { name: 'match_date', label: 'Start time', type: 'datetime', required: true, default: nowLocalInput },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      required: true,
      default: 'upcoming',
      options: [
        { value: 'upcoming', label: 'Upcoming' },
        { value: 'live', label: 'Live' },
        ...(editing ? [{ value: 'completed', label: 'Completed' }] : [])
      ],
      hint: editing ? 'To cancel a match, use the Cancel button in the list.' : undefined
    },
    {
      name: 'toss_winner_id',
      label: 'Toss won by',
      type: 'select',
      options: inMatch.map((t) => ({ value: t.id, label: t.name })),
      nullable: true,
      placeholder: 'Not decided'
    },
    {
      name: 'toss_decision',
      label: 'Chose to',
      type: 'select',
      options: [
        { value: 'bat', label: 'Bat' },
        { value: 'bowl', label: 'Bowl' }
      ],
      nullable: true,
      placeholder: 'Not decided'
    },
    {
      name: 'winner_id',
      label: 'Winner',
      type: 'select',
      options: inMatch.map((t) => ({ value: t.id, label: t.name })),
      nullable: true,
      placeholder: 'No winner (tie or no result)',
      editOnly: true,
      showIf: (v) => v.status === 'completed'
    },
    {
      name: 'result_summary',
      label: 'Result summary',
      type: 'text',
      wide: true,
      editOnly: true,
      showIf: (v) => v.status === 'completed',
      placeholder: 'India won by 4 wickets'
    },
    { name: 'is_featured', label: 'Featured', type: 'checkbox', checkLabel: 'Feature this match on the home page', wide: true }
  ];
};

const validateMatch = (values) =>
  values.team1_id && values.team1_id === values.team2_id ? 'Pick two different teams.' : null;

export default function MatchesAdmin() {
  const { notify } = useToast();
  const navigate = useNavigate();
  const refs = useRefData();
  const matchesQ = useAsync(() => api.matches.list(), []);
  useLiveRefresh(() => matchesQ.reload({ silent: true }));

  const [dialog, setDialog] = useState(null); // { type: 'create' | 'edit' | 'cancel' | 'delete', match? }
  const [busyId, setBusyId] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  const matches = asArray(matchesQ.data);
  const fieldsFor = useMemo(() => matchFields(refs, dialog?.type === 'edit' ? 'edit' : 'create'), [refs, dialog?.type]);

  const close = () => {
    setDialog(null);
    setDeleteError('');
  };
  const refresh = () => matchesQ.reload({ silent: true });

  const start = async (m) => {
    setBusyId(m.id);
    try {
      await api.matches.update(m.id, { status: 'live' });
      notify(`${m.title} is now live.`);
      refresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    setBusyId(dialog.match.id);
    setDeleteError('');
    try {
      await api.matches.remove(dialog.match.id);
      notify('Match deleted.');
      close();
      refresh();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-labelledby="matches-admin-h">
      <div className="panel-bar">
        <div>
          <h2 id="matches-admin-h">Matches</h2>
          <p>Create fixtures, start or cancel games, and correct details.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setDialog({ type: 'create' })}>
          <Plus size={16} aria-hidden="true" />
          New match
        </button>
      </div>

      {matchesQ.loading && !matchesQ.data && <div className="skeleton" style={{ height: 240 }} aria-hidden="true" />}
      {matchesQ.error && !matchesQ.data && <ErrorState error={matchesQ.error} onRetry={matchesQ.reload} title="Couldn’t load matches" />}
      {!matchesQ.loading && !matchesQ.error && matches.length === 0 && <EmptyState title="No matches yet">Create the first fixture with “New match”.</EmptyState>}

      {matches.length > 0 && (
        <div className="table-scroll">
          <table className="tbl admin-tbl">
            <thead>
              <tr>
                <th scope="col">Match</th>
                <th scope="col">Format</th>
                <th scope="col">Status</th>
                <th scope="col">Start</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {matches.map((m) => {
                const open = m.status === 'upcoming' || m.status === 'live';
                return (
                  <tr key={m.id}>
                    <td>
                      <span className="admin-title">
                        {Number(m.is_featured) === 1 && <Star size={13} aria-label="Featured" className="featured-star" />}
                        {m.title}
                      </span>
                      <span className="admin-sub">{m.venue_name || 'No venue'}</span>
                    </td>
                    <td>{m.format}</td>
                    <td>
                      <StatusBadge status={m.status} />
                    </td>
                    <td className="admin-date">{fmtMatchDate(m.match_date)}</td>
                    <td>
                      <div className="row-actions">
                        {open && (
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => navigate(`/admin?section=scoring&match=${m.id}`)}>
                            <Target size={14} aria-hidden="true" />
                            Score
                          </button>
                        )}
                        {m.status === 'upcoming' && (
                          <button type="button" className="btn btn-sm" disabled={busyId === m.id} onClick={() => start(m)}>
                            <Play size={14} aria-hidden="true" />
                            Start
                          </button>
                        )}
                        <button type="button" className="btn btn-sm" onClick={() => setDialog({ type: 'edit', match: m })} aria-label={`Edit ${m.title}`}>
                          <Pencil size={14} aria-hidden="true" />
                          Edit
                        </button>
                        {open && (
                          <button type="button" className="btn btn-sm" onClick={() => setDialog({ type: 'cancel', match: m })} aria-label={`Cancel ${m.title}`}>
                            <Ban size={14} aria-hidden="true" />
                            Cancel
                          </button>
                        )}
                        <button type="button" className="btn btn-sm btn-ghost-danger" onClick={() => setDialog({ type: 'delete', match: m })} aria-label={`Delete ${m.title}`}>
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {dialog?.type === 'create' && (
        <FormModal
          title="New match"
          mode="create"
          submitLabel="Create match"
          fields={fieldsFor}
          validate={validateMatch}
          onClose={close}
          onSubmit={async (payload) => {
            const created = await api.matches.create(payload);
            notify(`Created ${created?.match?.title || 'match'}.`);
            close();
            refresh();
          }}
        />
      )}

      {dialog?.type === 'edit' && (
        <FormModal
          title={`Edit ${dialog.match.title}`}
          mode="edit"
          submitLabel="Save changes"
          fields={fieldsFor}
          initial={dialog.match}
          validate={validateMatch}
          onClose={close}
          onSubmit={async (payload) => {
            await api.matches.update(dialog.match.id, payload);
            notify('Match updated.');
            close();
            refresh();
          }}
        />
      )}

      {dialog?.type === 'cancel' && (
        <CancelDialog
          match={dialog.match}
          onClose={close}
          onDone={() => {
            notify('Match cancelled.');
            close();
            refresh();
          }}
        />
      )}

      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title="Delete this match?"
          message={`“${dialog.match.title}” and its scorecard, commentary and stream link will be permanently removed. This can’t be undone.`}
          confirmLabel="Delete match"
          danger
          busy={busyId === dialog.match.id}
          error={deleteError}
          onConfirm={remove}
          onClose={close}
        />
      )}
    </section>
  );
}
