import { useAsync } from './useAsync.js';
import { api } from '../api/endpoints.js';
import { asArray } from '../lib/safe.js';

// Lists the admin forms need for their drop-downs (teams, venues, tournaments, categories).
// A failed lookup becomes an empty list so one broken endpoint never blocks a whole form.
export function useRefData() {
  const q = useAsync(async () => {
    const safe = (p) => p.catch(() => []);
    const [teams, tournaments, venues, categories] = await Promise.all([
      safe(api.teams.list()),
      safe(api.meta.tournaments()),
      safe(api.meta.venues()),
      safe(api.news.categories())
    ]);
    return {
      teams: asArray(teams),
      tournaments: asArray(tournaments),
      venues: asArray(venues),
      categories: asArray(categories)
    };
  }, []);

  return {
    teams: q.data?.teams ?? [],
    tournaments: q.data?.tournaments ?? [],
    venues: q.data?.venues ?? [],
    categories: q.data?.categories ?? [],
    loading: q.loading,
    reload: q.reload
  };
}
