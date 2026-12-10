import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAsync } from '../../hooks/useAsync.js';
import { asArray } from '../../lib/safe.js';
import { EmptyState, ErrorState } from '../StateViews.jsx';
import FormModal from './FormModal.jsx';
import { ConfirmDialog } from './Modal.jsx';
import { useToast } from './Toast.jsx';
import '../../styles/admin-crud.css';

// A full create / edit / delete panel for one kind of record.
//
// columns:      [{ key, label, render(row) }]
// fields:       field list (or function of values) for the form, see forms.js
// create/update/remove: API calls
// extraActions: (row, { refresh }) => extra buttons for each row
export default function CrudSection({
  title,
  blurb,
  singular,
  load,
  columns,
  fields,
  create,
  update,
  remove,
  rowTitle,
  searchText,
  validate,
  extraActions,
  deleteWarning,
  initialForCreate
}) {
  const { notify } = useToast();
  const q = useAsync(load, []);
  const [dialog, setDialog] = useState(null); // { type: 'create' | 'edit' | 'delete', row? }
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const rows = asArray(q.data);
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle && searchText ? rows.filter((r) => searchText(r).toLowerCase().includes(needle)) : rows;
  }, [rows, query, searchText]);

  const refresh = () => q.reload({ silent: true });
  const close = () => {
    setDialog(null);
    setDeleteError('');
  };

  const doDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await remove(dialog.row.id);
      notify(`${singular} deleted.`);
      close();
      refresh();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const heading = `crud-${singular.toLowerCase().replace(/\W+/g, '-')}`;

  return (
    <section aria-labelledby={heading}>
      <div className="panel-bar">
        <div>
          <h2 id={heading}>{title}</h2>
          <p>{blurb}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setDialog({ type: 'create' })}>
          <Plus size={16} aria-hidden="true" />
          New {singular.toLowerCase()}
        </button>
      </div>

      {searchText && rows.length > 0 && (
        <label className="field admin-search">
          <Search size={16} aria-hidden="true" />
          <input type="search" value={query} placeholder={`Search ${title.toLowerCase()}`} aria-label={`Search ${title}`} onChange={(e) => setQuery(e.target.value)} />
        </label>
      )}

      {q.loading && !q.data && <div className="skeleton" style={{ height: 240 }} aria-hidden="true" />}
      {q.error && !q.data && <ErrorState error={q.error} onRetry={q.reload} title={`Couldn’t load ${title.toLowerCase()}`} />}
      {!q.loading && !q.error && rows.length === 0 && <EmptyState title={`No ${title.toLowerCase()} yet`}>Add the first one with “New {singular.toLowerCase()}”.</EmptyState>}
      {rows.length > 0 && shown.length === 0 && <EmptyState title="No matches">Nothing matches “{query.trim()}”.</EmptyState>}

      {shown.length > 0 && (
        <div className="table-scroll">
          <table className="tbl admin-tbl">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key} scope="col">
                    {c.label}
                  </th>
                ))}
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.id}>
                  {columns.map((c) => (
                    <td key={c.key}>{c.render(row)}</td>
                  ))}
                  <td>
                    <div className="row-actions">
                      {extraActions?.(row, { refresh })}
                      <button type="button" className="btn btn-sm" onClick={() => setDialog({ type: 'edit', row })} aria-label={`Edit ${rowTitle(row)}`}>
                        <Pencil size={14} aria-hidden="true" />
                        Edit
                      </button>
                      <button type="button" className="btn btn-sm btn-ghost-danger" onClick={() => setDialog({ type: 'delete', row })} aria-label={`Delete ${rowTitle(row)}`}>
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialog?.type === 'create' && (
        <FormModal
          title={`New ${singular.toLowerCase()}`}
          mode="create"
          submitLabel={`Create ${singular.toLowerCase()}`}
          fields={fields}
          initial={initialForCreate}
          validate={validate}
          onClose={close}
          onSubmit={async (payload) => {
            await create(payload);
            notify(`${singular} created.`);
            close();
            refresh();
          }}
        />
      )}

      {dialog?.type === 'edit' && (
        <FormModal
          title={`Edit ${rowTitle(dialog.row)}`}
          mode="edit"
          submitLabel="Save changes"
          fields={fields}
          initial={dialog.row}
          validate={validate}
          onClose={close}
          onSubmit={async (payload) => {
            await update(dialog.row.id, payload);
            notify(`${singular} updated.`);
            close();
            refresh();
          }}
        />
      )}

      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title={`Delete ${singular.toLowerCase()}?`}
          message={`“${rowTitle(dialog.row)}” will be permanently removed. ${deleteWarning || ''}`.trim()}
          confirmLabel={`Delete ${singular.toLowerCase()}`}
          danger
          busy={deleting}
          error={deleteError}
          onConfirm={doDelete}
          onClose={close}
        />
      )}
    </section>
  );
}
