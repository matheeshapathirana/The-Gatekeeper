import { useEffect } from 'react';
import { gameBus } from '@/events/gameBus';
import type { LeaderboardEntry } from '@/events/types';

/**
 * Keeps one Server-Sent Events stream open while the desk is on screen and re-emits each
 * `leaderboard.updated` message on the game bus as `leaderboardUpdated`: the server's events
 * (layer 3) handed over to the client's (layer 1). EventSource reconnects by itself.
 */
export function useLeaderboardStream() {
  useEffect(() => {
    // Very old browsers (and jsdom in tests) have no EventSource; the panel still loads on open.
    if (typeof EventSource === 'undefined') return;

    const source = new EventSource('/api/events');
    source.addEventListener('leaderboard.updated', (event: MessageEvent) => {
      let payload: unknown;
      try {
        payload = JSON.parse(String(event.data));
      } catch {
        return;
      }
      const entries = (payload as { entries?: unknown } | null)?.entries;
      if (Array.isArray(entries)) gameBus.emit('leaderboardUpdated', { entries: entries as LeaderboardEntry[] });
    });

    return () => source.close();
  }, []);
}
