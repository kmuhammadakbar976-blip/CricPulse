// Helpers that turn a field list into form state and into an API payload.
//
// A field looks like:
//   { name, label, type, required, options, valueType, nullable, createOnly, showIf, default, hint, ... }
// type: text | textarea | number | select | color | checkbox | datetime | url

const resolveDefault = (field) => (typeof field.default === 'function' ? field.default() : field.default);
const isBlank = (v) => v === '' || v === null || v === undefined;

export const resolveFields = (fields, values) => (typeof fields === 'function' ? fields(values) : fields);

export function toForm(fields, source = {}) {
  const values = {};
  fields.forEach((f) => {
    const raw = source[f.name];
    if (f.type === 'checkbox') {
      values[f.name] = raw == null ? Boolean(resolveDefault(f)) : Boolean(Number(raw));
    } else if (f.type === 'datetime') {
      values[f.name] = raw ? String(raw).replace(' ', 'T').slice(0, 16) : resolveDefault(f) ?? '';
    } else {
      values[f.name] = raw == null ? resolveDefault(f) ?? '' : String(raw);
    }
  });
  return values;
}

// mode: 'create' omits blank fields so the server defaults apply;
//       'edit' sends blanks as null/'' so a value can be cleared.
export function toPayload(fields, values, mode) {
  const out = {};
  fields.forEach((f) => {
    if (f.showIf && !f.showIf(values)) return;
    if (mode === 'edit' && f.createOnly) return;
    if (mode === 'create' && f.editOnly) return;
    const v = values[f.name];

    if (f.type === 'checkbox') {
      out[f.name] = v ? 1 : 0;
      return;
    }
    if (isBlank(v)) {
      if (mode === 'edit') {
        if (f.nullable || f.type === 'number' || f.type === 'select') out[f.name] = null;
        else out[f.name] = '';
      }
      return;
    }
    if (f.type === 'number' || f.valueType === 'number') out[f.name] = Number(v);
    else if (f.type === 'datetime') out[f.name] = `${String(v).replace('T', ' ')}:00`;
    else out[f.name] = typeof v === 'string' ? v.trim() : v;
  });
  return out;
}

export function firstError(fields, values) {
  for (const f of fields) {
    if (f.showIf && !f.showIf(values)) continue;
    if (f.required && isBlank(values[f.name]) && f.type !== 'checkbox') return `${f.label} is required.`;
    if (f.type === 'number' && !isBlank(values[f.name])) {
      const n = Number(values[f.name]);
      if (!Number.isFinite(n)) return `${f.label} must be a number.`;
      if (f.min != null && n < f.min) return `${f.label} must be at least ${f.min}.`;
      if (f.max != null && n > f.max) return `${f.label} must be at most ${f.max}.`;
    }
  }
  return null;
}

// Local date-time for <input type="datetime-local">, rounded to the next quarter hour
export function nowLocalInput() {
  const d = new Date();
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
