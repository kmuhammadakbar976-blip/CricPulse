import { readableOn } from '../lib/format.js';

// A small kit-coloured disc carrying the team's short code.
export default function TeamBadge({ short, color, size = 'md' }) {
  return (
    <span
      className={`tbadge tbadge-${size}`}
      style={{ background: color || 'var(--surface-2)', color: readableOn(color) }}
      aria-hidden="true"
    >
      {(short || '').slice(0, 3)}
    </span>
  );
}
