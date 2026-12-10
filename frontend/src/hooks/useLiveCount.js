import { useEffect, useState } from 'react';
import { api } from '../api/endpoints.js';
import { getSocket } from '../lib/socket.js';

// Number of matches currently live. Refreshes whenever the server reports a change.
export function useLiveCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = () =>
      api.matches
        .live()
        .then((list) => alive && setCount(list.length))
        .catch(() => {});

    load();
    const socket = getSocket();
    socket.on('matches_updated', load);
    return () => {
      alive = false;
      socket.off('matches_updated', load);
    };
  }, []);

  return count;
}
