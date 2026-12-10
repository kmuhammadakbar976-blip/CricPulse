import { useState } from 'react';
import { api } from '../../api/endpoints.js';
import { ConfirmDialog } from './Modal.jsx';

export default function CancelDialog({ match, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await api.matches.cancel(match.id, reason.trim() || undefined);
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title="Cancel this match?"
      message={`${match.title} will be marked as cancelled. Scoring stops and the reason is added to the commentary.`}
      confirmLabel="Cancel match"
      danger
      busy={busy}
      error={error}
      onConfirm={confirm}
      onClose={onClose}
    >
      <div className="fi">
        <label className="fi-label" htmlFor="cancel-reason">
          Reason (shown to fans)
        </label>
        <input id="cancel-reason" className="fi-input" value={reason} placeholder="Persistent heavy rain" onChange={(e) => setReason(e.target.value)} />
      </div>
    </ConfirmDialog>
  );
}
