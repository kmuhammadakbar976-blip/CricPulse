import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { Activity, BarChart3, CornerDownLeft, Newspaper, Radio, Search, Trophy, Tv, UserRound, Users, X } from 'lucide-react';
import { api } from '../api/endpoints.js';
import '../styles/palette.css';

const GROUPS = [
  {
    key: 'matches',
    label: 'Matches',
    icon: Activity,
    href: (r) => `/match/${r.id}`,
    title: (r) => r.title,
    meta: (r) => [r.team1_short && r.team2_short ? `${r.team1_short} v ${r.team2_short}` : '', r.format, r.status].filter(Boolean).join(', ')
  },
  {
    key: 'teams',
    label: 'Teams',
    icon: Users,
    href: (r) => `/teams/${r.id}`,
    title: (r) => r.name,
    meta: (r) => [r.short_name, r.country].filter(Boolean).join(', ')
  },
  {
    key: 'players',
    label: 'Players',
    icon: UserRound,
    href: (r) => `/players/${r.id}`,
    title: (r) => r.name,
    meta: (r) => [r.team_short, r.role].filter(Boolean).join(', ')
  },
  {
    key: 'articles',
    label: 'News',
    icon: Newspaper,
    href: (r) => `/news/${r.id}`,
    title: (r) => r.title,
    meta: (r) => r.author
  }
];

const QUICK_LINKS = [
  { label: 'Live scores', href: '/live', icon: Radio },
  { label: 'All matches', href: '/matches', icon: Trophy },
  { label: 'Teams', href: '/teams', icon: Users },
  { label: 'Players', href: '/players', icon: UserRound },
  { label: 'Player stats and comparison', href: '/stats', icon: BarChart3 },
  { label: 'News', href: '/news', icon: Newspaper },
  { label: 'Streams', href: '/streams', icon: Tv }
];

function Palette({ onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const navigate = useNavigate();

  const q = query.trim();
  const searching = q.length >= 2;

  // Debounced search
  useEffect(() => {
    if (!searching) {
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
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, searching]);

  // One flat list drives the keyboard navigation across groups
  const items = useMemo(() => {
    if (!searching) {
      return QUICK_LINKS.map((l) => ({ key: l.href, href: l.href, title: l.label, icon: l.icon, group: 'Go to' }));
    }
    if (!results) return [];
    return GROUPS.flatMap((g) =>
      (Array.isArray(results[g.key]) ? results[g.key] : []).map((row) => ({
        key: `${g.key}-${row.id}`,
        href: g.href(row),
        title: g.title(row),
        meta: g.meta(row),
        icon: g.icon,
        group: g.label
      }))
    );
  }, [searching, results]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Keep the highlighted row in view
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, items]);

  const open = (item) => {
    if (!item) return;
    onClose();
    navigate(item.href);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, Math.max(items.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      open(items[active]);
    } else if (e.key === 'Tab') {
      e.preventDefault(); // keep focus inside the dialog
    }
  };

  let lastGroup = null;

  return (
    <div className="palette-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search CricPulse" onKeyDown={onKeyDown}>
        <div className="palette-input">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            placeholder="Search matches, teams, players and news"
            aria-label="Search"
            aria-controls="palette-list"
            autoComplete="off"
            spellCheck="false"
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
          />
          <button type="button" className="palette-close" aria-label="Close search" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="palette-list" id="palette-list" role="listbox" ref={listRef}>
          {failed && <p className="palette-note">Search is unavailable. Check that the server is running.</p>}
          {!failed && searching && results && items.length === 0 && <p className="palette-note">Nothing found for “{q}”.</p>}
          {!failed && searching && !results && <p className="palette-note">Searching…</p>}

          {!failed &&
            items.map((item, i) => {
              const header = item.group !== lastGroup ? item.group : null;
              lastGroup = item.group;
              const Icon = item.icon;
              return (
                <div key={item.key}>
                  {header && <div className="palette-group">{header}</div>}
                  <button
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={i === active}
                    className={`palette-item${i === active ? ' is-active' : ''}`}
                    onMouseMove={() => i !== active && setActive(i)}
                    onClick={() => open(item)}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span className="palette-title">{item.title}</span>
                    {item.meta && <span className="palette-meta">{item.meta}</span>}
                  </button>
                </div>
              );
            })}
        </div>

        <footer className="palette-foot" aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>
              <CornerDownLeft size={11} />
            </kbd>{' '}
            to open
          </span>
          <span>
            <kbd>Esc</kbd> to close
          </span>
        </footer>
      </div>
    </div>
  );
}

// Nav-bar trigger. Ctrl+K (or Cmd+K, or "/") opens the search dialog from anywhere.
export default function SearchBox() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const { pathname } = useLocation();

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Stop the page behind the dialog from scrolling
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <div className="search">
      <button
        ref={triggerRef}
        type="button"
        className="search-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Search CricPulse"
        onClick={() => setOpen(true)}
      >
        <Search size={16} aria-hidden="true" />
        <span>Search teams, players, matches</span>
        <kbd className="search-kbd">Ctrl K</kbd>
      </button>
      {open && createPortal(<Palette onClose={close} />, document.body)}
    </div>
  );
}
