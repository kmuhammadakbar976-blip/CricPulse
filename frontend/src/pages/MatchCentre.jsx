import { Suspense, lazy } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useMatchLive } from '../hooks/useMatchLive.js';
import { asArray } from '../lib/safe.js';
import MatchHeader from '../components/match/MatchHeader.jsx';
import Scorecard from '../components/match/Scorecard.jsx';
import Commentary from '../components/match/Commentary.jsx';
import Squads from '../components/match/Squads.jsx';
import MatchInfo from '../components/match/MatchInfo.jsx';
import { ErrorState } from '../components/StateViews.jsx';
import '../styles/match-centre.css';

// Charts are only downloaded when the Analytics tab is opened
const Analytics = lazy(() => import('../components/match/Analytics.jsx'));

const TABS = [
  { key: 'scorecard', label: 'Scorecard' },
  { key: 'commentary', label: 'Commentary' },
  { key: 'analytics', label: 'Analytics' },
  { key: 'squads', label: 'Squads' },
  { key: 'info', label: 'Match info' }
];

export default function MatchCentre() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab = TABS.some((t) => t.key === requested) ? requested : 'scorecard';

  const { data, loading, error, reload } = useMatchLive(id);

  const back = (
    <Link to="/matches" className="back-link">
      <ArrowLeft size={15} aria-hidden="true" />
      All matches
    </Link>
  );

  if (loading && !data) {
    return (
      <div className="container page-pad">
        {back}
        <div className="skeleton hero-skeleton" aria-hidden="true" />
      </div>
    );
  }

  if (error && !data) {
    const missing = error.status === 404;
    return (
      <div className="container page-pad">
        {back}
        <ErrorState
          error={error}
          onRetry={missing ? undefined : reload}
          title={missing ? 'Match not found' : 'Couldn’t load this match'}
        />
      </div>
    );
  }

  const { details, prob } = data;
  const match = details.match;
  const innings = asArray(details.innings);
  const squads = asArray(details.squads);

  return (
    <div className="container page-pad mc">
      {back}
      <MatchHeader match={match} innings={innings} stream={details.stream} prob={prob} />

      <div className="tabs mc-tabs" role="tablist" aria-label="Match sections">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={`tab${tab === t.key ? ' is-on' : ''}`}
            onClick={() => setParams(t.key === 'scorecard' ? {} : { tab: t.key }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === 'scorecard' && <Scorecard innings={innings} squads={squads} />}
        {tab === 'commentary' && <Commentary matchId={match.id} innings={innings} />}
        {tab === 'analytics' && (
          <Suspense fallback={<div className="skeleton" style={{ height: 320 }} aria-hidden="true" />}>
            <Analytics match={match} innings={innings} />
          </Suspense>
        )}
        {tab === 'squads' && <Squads match={match} squads={squads} />}
        {tab === 'info' && <MatchInfo match={match} prediction={details.latestPrediction} />}
      </div>
    </div>
  );
}
