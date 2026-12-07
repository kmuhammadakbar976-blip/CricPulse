import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Menu, Settings2, X } from 'lucide-react';
import Logo from './Logo.jsx';
import SearchBox from './SearchBox.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { useLiveCount } from '../hooks/useLiveCount.js';

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/live', label: 'Live', live: true },
  { to: '/matches', label: 'Matches' },
  { to: '/teams', label: 'Teams' },
  { to: '/players', label: 'Players' },
  { to: '/news', label: 'News' },
  { to: '/streams', label: 'Streams' }
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const liveCount = useLiveCount();

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Logo />

        <nav id="primary-nav" className={`nav-links${open ? ' is-open' : ''}`} aria-label="Primary">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}>
              {l.label}
              {l.live && liveCount > 0 && (
                <span className="nav-live" aria-label={`${liveCount} live now`}>
                  <span className="pulse-dot" aria-hidden="true" />
                  {liveCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="nav-tools">
          <SearchBox />
          <NavLink to="/admin" className="icon-btn" aria-label="Admin console" title="Admin console">
            <Settings2 size={18} />
          </NavLink>
          <ThemeToggle />
          <button
            type="button"
            className="icon-btn nav-burger"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="primary-nav"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
