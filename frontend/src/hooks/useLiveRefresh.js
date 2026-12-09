import { useEffect, useRef } from 'react';
import { getSocket } from '../lib/socket.js';

// Calls `callback` (debounced) whenever the server pushes one of the given Socket.IO events.
// One ball can fire several events at once, so bursts are collapsed into a single refresh.
export function useLiveRefresh(callback, events = ['matches_updated'], delay = 250) {
  const saved = useRef(callback);
  saved.current = callback;
  const key = events.join('|');

  useEffect(() => {
    const socket = getSocket();
    const names = key.split('|');
    let timer;
    const handler = () => {
      clearTimeout(timer);
      timer = setTimeout(() => saved.current(), delay);
    };
    names.forEach((name) => socket.on(name, handler));
    return () => {
      clearTimeout(timer);
      names.forEach((name) => socket.off(name, handler));
    };
  }, [key, delay]);
}
