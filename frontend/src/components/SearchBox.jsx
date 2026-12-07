import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { api } from '../api/endpoints.js';

const GROUPS = [
  {
    key: 'matches',
    label: 'Matches',
    href: (r) => `/match/${r.id}`,
    title: (r) => r.title,
    meta: (r) => [r.status, r.format].filter(Boolean).join(', ')
  },
  {
    key: 'teams',
    label: 'Teams',
    href: (r) => `/teams/${r.id}`,
    title: (r) => r.name,
    meta: (r) => r.short_name
  },
  {
    key: 'players',
    label: 'Players',
    href: (r) => `/players/${r.id}`,
    title: (r) => r.name,
    meta: (r) => [r.team_short, r.role].filter(Boolean).join(', ')
  },
  {
    key: 'articles',
    label: 'News',
    href: (r) => `/news/${r.id}`,
    title: (r) => r.title,
    meta: (r) => r.author
  }
];

export default function SearchBox() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState(false);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Debounced lookup
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      setFailed(false);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .search(q)
        .then((data) => {
          if (cancelled) return;
          setResults(data);
          setFailed(false);
          setActive(0);
        })
        .catch(() => !cancelled && setFailed(true));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  // Flat list so the arrow keys can walk across groups
  const items = useMemo(() => {
    if (!results) return [];
    return GROUPS.flatMap((g) => (results[g.key] || []).map((row) => ({ group: g, row })));
  }, [results]);

  // Close when the route changes or the user clicks elsewhere
  useEffect(() => {
    setOpen(false);
    setQuery('');
    setResults(null);
  }, [location.pathname]);

  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const go = (item) => {
    if (!item) return;
    navigate(item.group.href(item.row));
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, Math.max(items.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(items[active]);
    }
  };

  const showPanel = open && query.trim().length >= 2;
  let flatIndex = -1;

  return (
    <div className="search" ref={wrapRef} role="search">
      <Search size={16} className="search-icon" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        value={query}
        placeholder="Search teams, players, matches"
        aria-label="Search CricPulse"
        aria-expanded={showPanel}
        autoComplete="off"
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {query && (
        <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQuery('')}>
          <X size={14} />
        </button>
      )}
      {!query && <kbd className="search-kbd">Ctrl K</kbd>}

      {showPanel && (
        <div className="search-panel" role="listbox">
          {failed && <p className="search-note">Search is unavailable. Check that the server is running.</p>}
          {!failed && results && items.length === 0 && (
            <p className="search-note">Nothing found for “{query.trim()}”.</p>
          )}
          {!failed &&
            GROUPS.map((g) => {
              const rows = results?.[g.key] || [];
              if (!rows.length) return null;
              return (
                <div key={g.key} className="search-group">
                  <div className="search-group-label">{g.label}</div>
                  {rows.map((row) => {
                    flatIndex += 1;
                    const idx = flatIndex;
                    return (
                      <button
                        type="button"
                        role="option"
                        aria-selected={idx === active}
                        key={`${g.key}-${row.id}`}
                        className={`search-item${idx === active ? ' is-active' : ''}`}
                        onMouseEnter={() => setActive(idx)}
                        onClick={() => go({ group: g, row })}
                      >
                        <span className="search-item-title">{g.title(row)}</span>
                        <span className="search-item-meta">{g.meta(row)}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
