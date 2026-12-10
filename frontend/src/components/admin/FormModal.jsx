import { useMemo, useState } from 'react';
import { Modal } from './Modal.jsx';
import { firstError, resolveFields, toForm, toPayload } from './forms.js';

function Control({ field, value, onChange, disabled }) {
  const id = `f-${field.name}`;
  const common = { id, name: field.name, disabled, required: field.required, 'aria-describedby': field.hint ? `${id}-hint` : undefined };

  if (field.type === 'textarea') {
    return <textarea {...common} className="fi-input" rows={field.rows || 4} value={value} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />;
  }
  if (field.type === 'select') {
    return (
      <select {...common} className="fi-input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{field.placeholder || (field.required ? 'Choose…' : 'None')}</option>
        {(field.options || []).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === 'checkbox') {
    return (
      <label className="fi-check" htmlFor={id}>
        <input {...common} type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
        <span>{field.checkLabel || field.label}</span>
      </label>
    );
  }
  const typeMap = { number: 'number', color: 'color', datetime: 'datetime-local', url: 'text', text: 'text' };
  return (
    <input
      {...common}
      className={`fi-input${field.type === 'color' ? ' fi-color' : ''}`}
      type={typeMap[field.type] || 'text'}
      value={value}
      min={field.min}
      max={field.max}
      step={field.step}
      placeholder={field.placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}


// The labelled controls for a field list. Shared by FormModal and the player-stats dialog.
export function FieldGrid({ fields, values, mode = 'create', onChange }) {
  return fields.map((f) => {
    if (f.showIf && !f.showIf(values)) return null;
    const disabled = Boolean(f.disabled || (mode === 'edit' && f.createOnly));
    return (
      <div key={f.name} className={`fi${f.wide || f.type === 'textarea' ? ' is-wide' : ''}`}>
        {f.type !== 'checkbox' && (
          <label className="fi-label" htmlFor={`f-${f.name}`}>
            {f.label}
            {f.required && !disabled && <span aria-hidden="true"> *</span>}
          </label>
        )}
        <Control field={f} value={values[f.name] ?? ''} disabled={disabled} onChange={(v) => onChange(f.name, v)} />
        {f.hint && (
          <p className="fi-hint" id={`f-${f.name}-hint`}>
            {f.hint}
          </p>
        )}
      </div>
    );
  });
}

// A form in a dialog, generated from a field list.
// `fields` is an array, or a function of the current values (for dependent drop-downs).
export default function FormModal({ title, fields, initial, mode = 'create', submitLabel = 'Save', validate, onSubmit, onClose, wide = true }) {
  const [values, setValues] = useState(() => toForm(resolveFields(fields, initial || {}), initial || {}));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const current = useMemo(() => resolveFields(fields, values), [fields, values]);
  const set = (name, v) => {
    setValues((prev) => ({ ...prev, [name]: v }));
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem = firstError(current, values) || (validate ? validate(values) : null);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSubmit(toPayload(current, values, mode), values);
    } catch (err) {
      setError(err.message || 'Something went wrong.');
      setBusy(false);
    }
  };

  return (
    <Modal
      title={title}
      onClose={onClose}
      busy={busy}
      wide={wide}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="admin-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : submitLabel}
          </button>
        </>
      }
    >
      <form id="admin-form" className="fi-grid" onSubmit={submit} noValidate>
        <FieldGrid fields={current} values={values} mode={mode} onChange={set} />
        {error && (
          <p className="form-error fi-wide" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
