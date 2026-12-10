import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/endpoints.js';
import { useAsync } from '../hooks/useAsync.js';
import { useLiveRefresh } from '../hooks/useLiveRefresh.js';
import { asArray } from '../lib/safe.js';
import PageHeader from '../components/PageHeader.jsx';
import LiveCard from '../components/LiveCard.jsx';
import MatchCard from '../components/MatchCard.jsx';
import { CardSkeletons, EmptyState, ErrorState } from '../components/StateViews.jsx';
import '../styles/matches.css';

export default function Live() {
  const liveQ = useAsync(() => api.matches.live(), []);
  const upcomingQ = useAsync(() => api.matches.upcoming(), []);

  useLiveRefresh(() => {
    liveQ.reload({ silent: true });
    upcomingQ.reload({ silent: true });
  });

  const live = useMemo(
    () => [...asArray(liveQ.data)].sort((a, b) => Number(b.is_featured) - Number(a.is_featured)),
    [liveQ.data]
  );
  const upcoming = asArray(upcomingQ.data).slice(0, 4);

  return (
    <div className="container page-pad">
      <PageHeader
        title="Live scores"
        subtitle="Every match in play, updated ball by ball. No refresh needed."
      >
        {!liveQ.loading && !liveQ.error && (
          <span className={`badge ${live.length ? 'badge-live' : ''}`}>
            {live.length ? (
              <>
                <span className="pulse-dot" aria-hidden="true" />
                {live.length} live now
              </>
            ) : (
              'Nothing live'
            )}
          </span>
        )}
      </PageHeader>

      {liveQ.loading && <CardSkeletons count={2} height={300} />}
      {liveQ.error && <ErrorState error={liveQ.error} onRetry={liveQ.reload} title="Couldn’t load live matches" />}

      {!liveQ.loading && !liveQ.error && live.length === 0 && (
        <EmptyState title="No matches are live right now">
          Scores appear here the moment a match starts.{' '}
          <Link to="/matches" className="inline-link">
            Browse all matches
          </Link>
        </EmptyState>
      )}

      {live.length > 0 && (
        <div className="lcard-grid">
          {live.map((m) => (
            <LiveCard key={m.id} match={m} />
          ))}
        </div>
      )}

      {upcoming.length > 0 && (
        <section className="block" aria-labelledby="next-up">
          <div className="section-head">
            <h2 id="next-up">Coming up next</h2>
            <Link to="/matches?status=upcoming" className="section-link">
              All upcoming
            </Link>
          </div>
          <div className="mcard-grid">
            {upcoming.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
