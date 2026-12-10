import { useEffect } from 'react';
import { api } from '../api/endpoints.js';
import { getSocket } from '../lib/socket.js';
import { useAsync } from './useAsync.js';
import { useLiveRefresh } from './useLiveRefresh.js';

// Loads one match (scorecard, commentary, squads, win probability) and keeps it live:
// joins the match's Socket.IO room and re-fetches whenever the server reports a change.
export function useMatchLive(id) {
  const query = useAsync(async () => {
    const [details, probability] = await Promise.all([
      api.matches.get(id),
      api.analytics.probability(id).catch(() => null)
    ]);
    return { details, prob: probability?.latest ?? null };
  }, [id]);

  useEffect(() => {
    const socket = getSocket();
    const matchId = Number(id);
    const join = () => socket.emit('join_match', matchId);
    join();
    socket.on('connect', join); // re-join after a dropped connection
    return () => {
      socket.off('connect', join);
      socket.emit('leave_match', matchId);
    };
  }, [id]);

  useLiveRefresh(() => query.reload({ silent: true }), ['score_update', 'match_status_update', 'analytics_update'], 200);

  return query;
}
