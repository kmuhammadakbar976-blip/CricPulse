import { Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Newspaper, ShieldAlert, Target, Trophy, Tv, UserRound, Users } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import MatchesAdmin from '../components/admin/MatchesAdmin.jsx';
import ScoringAdmin from '../components/admin/ScoringAdmin.jsx';
import TeamsAdmin from '../components/admin/TeamsAdmin.jsx';
import PlayersAdmin from '../components/admin/PlayersAdmin.jsx';
import NewsAdmin from '../components/admin/NewsAdmin.jsx';
import StreamsAdmin from '../components/admin/StreamsAdmin.jsx';
import { ToastProvider } from '../components/admin/Toast.jsx';
import '../styles/admin.css';

const SECTIONS = [
  { key: 'matches', label: 'Matches', icon: Trophy, Component: MatchesAdmin },
  { key: 'scoring', label: 'Live scoring', icon: Target, Component: ScoringAdmin },
  { key: 'teams', label: 'Teams', icon: Users, Component: TeamsAdmin },
  { key: 'players', label: 'Players', icon: UserRound, Component: PlayersAdmin },
  { key: 'news', label: 'News', icon: Newspaper, Component: NewsAdmin },
  { key: 'streams', label: 'Streams', icon: Tv, Component: StreamsAdmin }
];

export default function Admin() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('section');
  const section = SECTIONS.find((s) => s.key === requested) || SECTIONS[0];
  const { Component } = section;

  const go = (key) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams();
        next.set('section', key);
        return next;
      },
      { replace: true }
    );

  return (
    <ToastProvider>
      <div className="container page-pad admin">
        <PageHeader title="Admin console" subtitle="Manage fixtures, scoring, squads, news and streams." />

        <p className="admin-warning" role="note">
          <ShieldAlert size={16} aria-hidden="true" />
          There is no sign-in. Anyone who can open this app can change its data.
        </p>

        <div className="tabs" role="tablist" aria-label="Admin sections">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            return (
              <button key={s.key} type="button" role="tab" aria-selected={section.key === s.key} className={`tab${section.key === s.key ? ' is-on' : ''}`} onClick={() => go(s.key)}>
                <Icon size={16} aria-hidden="true" />
                {s.label}
              </button>
            );
          })}
        </div>

        <div role="tabpanel">
          <Suspense fallback={<div className="skeleton" style={{ height: 240 }} aria-hidden="true" />}>
            <Component />
          </Suspense>
        </div>
      </div>
    </ToastProvider>
  );
}
