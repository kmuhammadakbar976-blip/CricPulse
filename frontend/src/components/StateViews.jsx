import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function ErrorState({ error, onRetry, title = 'Couldn’t load this' }) {
  return (
    <div className="state-box" role="alert">
      <AlertTriangle size={28} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{error?.message || 'Something went wrong.'}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={() => onRetry()}>
          <RefreshCw size={15} aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="state-box">
      <Inbox size={28} aria-hidden="true" />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}

export function CardSkeletons({ count = 4, height = 168 }) {
  return (
    <div className="mcard-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton" style={{ height }} />
      ))}
    </div>
  );
}
