import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/endpoints.js';
import { useAsync } from '../hooks/useAsync.js';
import { getSocket } from '../lib/socket.js';
import { pickHero, sortByDateAsc, sortByDateDesc } from '../lib/match.js';
import LiveHero from '../components/LiveHero.jsx';
import MatchCard from '../components/MatchCard.jsx';
import NewsCard from '../components/NewsCard.jsx';
import TopBatters from '../components/TopBatters.jsx';
import { CardSkeletons, EmptyState, ErrorState } from '../components/StateViews.jsx';
import '../styles/home.css';

function SectionHeader({ title, to, linkLabel }) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {to && (
        <Link to={to} className="section-link">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

export default function Home() {
  const matchesQ = useAsync(() => api.matches.list(), []);
  const newsQ = useAsync(() => api.news.list(), []);

  const matches = matchesQ.data || [];
  const groups = useMemo(
    () => ({
      live: matches.filter((m) => m.status === 'live'),
      upcoming: matches.filter((m) => m.status === 'upcoming').sort(sortByDateAsc),
      results: matches.filter((m) => m.status === 'completed' || m.status === 'cancelled').sort(sortByDateDesc)
    }),
    [matches]
  );

  // Featured match for the big scoreboard (the visitor can switch between live games)
  const [pickedId, setPickedId] = useState(null);
  const heroListed = matches.find((m) => m.id === pickedId) || pickHero(matches);
  const heroId = heroListed?.id ?? null;

  const heroQ = useAsync(
    () =>
      heroId
        ? Promise.all([api.matches.get(heroId), api.analytics.probability(heroId).catch(() => null)])
        : Promise.resolve(null),
    [heroId]
  );

  const detail = heroQ.data?.[0];
  const prob = heroQ.data?.[1]?.latest || null;
  const hero =
    heroListed && detail && detail.match?.id === heroId
      ? { ...heroListed, ...detail.match, innings: detail.innings }
      : heroListed;

  // Keep everything fresh when the server reports a score change
  const reloadMatches = matchesQ.reload;
  const reloadHero = heroQ.reload;
  useEffect(() => {
    const socket = getSocket();
    const refresh = () => {
      reloadMatches({ silent: true });
      reloadHero({ silent: true });
    };
    socket.on('matches_updated', refresh);
    return () => socket.off('matches_updated', refresh);
  }, [reloadMatches, reloadHero]);

  const [tab, setTab] = useState(null);
  const activeTab = tab || (groups.live.length ? 'live' : groups.upcoming.length ? 'upcoming' : 'results');
  const tabs = [
    { key: 'live', label: 'Live', count: groups.live.length },
    { key: 'upcoming', label: 'Upcoming', count: groups.upcoming.length },
    { key: 'results', label: 'Results', count: groups.results.length }
  ];
  const shown = groups[activeTab].slice(0, 6);

  const articles = newsQ.data || [];

  return (
    <>
      {/* Featured scoreboard */}
      <div className="container hero-wrap">
        {matchesQ.loading && <div className="skeleton hero-skeleton" aria-hidden="true" />}
        {matchesQ.error && <ErrorState error={matchesQ.error} onRetry={matchesQ.reload} title="Couldn’t load matches" />}
        {!matchesQ.loading && !matchesQ.error && !hero && (
          <EmptyState title="No matches yet">Matches added in the admin console will appear here.</EmptyState>
        )}
        {hero && (
          <>
            {groups.live.length > 1 && (
              <div className="hero-tabs" role="tablist" aria-label="Live matches">
                {groups.live.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={m.id === heroId}
                    className={m.id === heroId ? 'is-on' : ''}
                    onClick={() => setPickedId(m.id)}
                  >
                    {m.team1_short} v {m.team2_short}
                    <small>{m.format}</small>
                  </button>
                ))}
              </div>
            )}
            <LiveHero match={hero} commentary={detail?.commentary?.[0]} prob={prob} />
          </>
        )}
      </div>

      {/* Matches + stats */}
      <div className="container home-grid">
        <section aria-labelledby="matches-h">
          <div className="section-head">
            <h2 id="matches-h">Matches</h2>
            <Link to="/matches" className="section-link">
              All matches
            </Link>
          </div>

          <div className="seg seg-wide" role="tablist" aria-label="Match status">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={activeTab === t.key}
                className={activeTab === t.key ? 'is-on' : ''}
                onClick={() => setTab(t.key)}
              >
                {t.label}
                <span className="seg-count num">{t.count}</span>
              </button>
            ))}
          </div>

          {matchesQ.loading && <CardSkeletons count={4} />}
          {!matchesQ.loading && !matchesQ.error && shown.length === 0 && (
            <EmptyState title={`No ${activeTab === 'results' ? 'results' : activeTab + ' matches'}`}>
              Check another tab, or come back when the next match starts.
            </EmptyState>
          )}
          {shown.length > 0 && (
            <div className="mcard-grid">
              {shown.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          )}
        </section>

        <aside>
          <TopBatters />
        </aside>
      </div>

      {/* News */}
      <div className="container news-section">
        <SectionHeader title="Latest news" to="/news" linkLabel="All news" />
        {newsQ.loading && <CardSkeletons count={3} height={220} />}
        {newsQ.error && <ErrorState error={newsQ.error} onRetry={newsQ.reload} title="Couldn’t load news" />}
        {!newsQ.loading && !newsQ.error && articles.length === 0 && (
          <EmptyState title="No articles yet">News published in the admin console will appear here.</EmptyState>
        )}
        {articles.length > 0 && (
          <div className="news-grid">
            <NewsCard article={articles[0]} lead />
            <div className="news-stack">
              {articles.slice(1, 4).map((a) => (
                <NewsCard key={a.id} article={a} />
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
