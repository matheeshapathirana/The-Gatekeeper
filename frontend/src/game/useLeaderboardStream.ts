import { useEffect } from 'react';
import { gameBus } from '@/events/gameBus';
import type { LeaderboardEntry } from '@/events/types';

const RETRY_FIRST_MS = 5_000;
const RETRY_MAX_MS = 60_000;

function onLeaderboard(event: MessageEvent) {
  let payload: unknown;
  try {
    payload = JSON.parse(String(event.data));
  } catch {
    return;
  }
  const entries = (payload as { entries?: unknown } | null)?.entries;
  if (Array.isArray(entries)) gameBus.emit('leaderboardUpdated', { entries: entries as LeaderboardEntry[] });
}

/**
 * Keeps one Server-Sent Events stream open while the desk is on screen and re-emits each
 * `leaderboard.updated` message on the game bus as `leaderboardUpdated`: the server's events
 * (layer 3) handed over to the client's (layer 1).
 *
 * EventSource reconnects by itself after a dropped connection (Vercel ends every stream after
 * 300 s), but gives up for good if a reconnect is answered with an error (a 5xx, or a 401 after
 * signing out everywhere). Then this hook opens a new stream after 5 s, doubling to at most 60 s.
 */
export function useLeaderboardStream() {
  useEffect(() => {
    // Very old browsers (and jsdom in tests) have no EventSource; the panel still loads on open.
    if (typeof EventSource === 'undefined') return;

    let source: EventSource;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let wait = RETRY_FIRST_MS;

    const connect = () => {
      const current = new EventSource('/api/events');
      source = current;
      current.addEventListener('open', () => {
        wait = RETRY_FIRST_MS;
      });
      current.addEventListener('leaderboard.updated', onLeaderboard);
      current.addEventListener('error', () => {
        // Still CONNECTING means the browser is already retrying; only a CLOSED stream needs us.
        if (current.readyState !== EventSource.CLOSED) return;
        current.close();
        retry = setTimeout(connect, wait);
        wait = Math.min(wait * 2, RETRY_MAX_MS);
      });
    };

    connect();
    return () => {
      clearTimeout(retry);
      source.close();
    };
  }, []);
}
