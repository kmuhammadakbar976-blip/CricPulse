import { Moon, Sun } from 'lucide-react';
import { api } from './api/endpoints.js';
import { useAsync } from './hooks/useAsync.js';
import { useTheme } from './theme/ThemeContext.jsx';

// Temporary setup screen: proves the theme switch and the backend connection work.
// It is replaced by the real layout and pages in the next steps.
export default function App() {
  const { theme, toggleTheme } = useTheme();
  const health = useAsync(() => api.health(), []);

  return (
    <main className="container" style={{ paddingTop: 80, display: 'grid', gap: 20, justifyItems: 'start' }}>
      <h1 style={{ fontSize: 44 }}>CricPulse frontend is set up</h1>
      <p style={{ color: 'var(--text-dim)', maxWidth: '56ch' }}>
        React, routing, themes and the API client are in place. Pages and layout arrive in the next steps.
      </p>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <button className="btn btn-primary" onClick={toggleTheme}>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          Switch to {theme === 'dark' ? 'light' : 'dark'} theme
        </button>

        {health.loading && <span className="badge">Checking server…</span>}
        {health.error && <span className="badge badge-live">{health.error.message}</span>}
        {health.data && <span className="badge badge-accent">Backend connected ({health.data.db.client})</span>}
      </div>
    </main>
  );
}
