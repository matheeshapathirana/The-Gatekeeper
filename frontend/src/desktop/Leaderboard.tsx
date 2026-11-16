import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/api/client';
import { fetchLeaderboard } from '@/api/game';
import { Button } from '@/components/ui/button';
import { useGameEvent } from '@/events/useGameEvent';
import type { LeaderboardEntry } from '@/events/types';
import { cn } from '@/lib/utils';
import { useShare } from '@/share/useShare';
import { AppWindow } from './AppWindow';

function Row({ entry }: { entry: LeaderboardEntry }) {
  return (
    <tr aria-current={entry.you ? 'true' : undefined} className={cn('border-b-2 border-ink/20', entry.you && 'bg-sun font-bold')}>
      <td className="py-1.5 pr-3 font-mono">{entry.rank}</td>
      <td className="py-1.5 pr-3">
        {entry.displayName}
        {entry.you && <span className="ml-1.5 text-muted">(you)</span>}
      </td>
      <td className="py-1.5 text-right font-mono">{entry.score.toLocaleString('en-GB')}</td>
    </tr>
  );
}

/** The top 10, loaded on open and then replaced live by `leaderboardUpdated` from the SSE stream. */
export function Leaderboard({ onClose }: { onClose: () => void }) {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [you, setYou] = useState<LeaderboardEntry | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Once a live update has arrived, a slower fetch must not put older entries back.
  const liveSeen = useRef(false);
  const { share, busy, dialog } = useShare();

  const load = useCallback((signal: { cancelled: boolean }) => {
    setError(null);
    fetchLeaderboard()
      .then((board) => {
        if (signal.cancelled) return;
        setYou(board.you);
        if (!liveSeen.current) setEntries(board.entries);
      })
      .catch((e: unknown) => {
        if (signal.cancelled) return;
        setError(e instanceof ApiError ? e.message : 'Could not load the leaderboard.');
      });
  }, []);

  useEffect(() => {
    const signal = { cancelled: false };
    load(signal);
    return () => {
      signal.cancelled = true;
    };
  }, [load]);

  useGameEvent('leaderboardUpdated', ({ entries: live }) => {
    liveSeen.current = true;
    // The live list has no row for a player outside the top 10, so when an update pushes you
    // out, ask once for your new rank instead of letting your row vanish.
    const pushedOut = (entries ?? []).some((e) => e.you) && !live.some((e) => e.you);
    setEntries(live);
    if (pushedOut) load({ cancelled: false });
  });

  // Your row under the table, only while the top 10 does not already show you.
  const showYou = you !== null && !(entries ?? []).some((e) => e.you);
  // The viewer's own row, wherever it is shown; null until they have passed a day.
  const mine = (entries ?? []).find((e) => e.you) ?? you;

  return (
    <AppWindow title="Leaderboard" onClose={onClose}>
      <div aria-live="polite">
        {entries === null && error === null && <p className="text-[14px] text-muted">Loading…</p>}
        {entries === null && error !== null && (
          <div className="flex flex-col items-start gap-3">
            <p className="text-[14px] text-ink">{error}</p>
            <Button size="sm" variant="neutral" onClick={() => load({ cancelled: false })}>
              Retry
            </Button>
          </div>
        )}
        {entries !== null && entries.length === 0 && !showYou && (
          <p className="text-[14px] text-muted">No one has passed a day yet.</p>
        )}
        {entries !== null && (entries.length > 0 || showYou) && (
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b-3 border-ink">
                <th className="py-1.5 pr-3">Rank</th>
                <th className="py-1.5 pr-3">Player</th>
                <th className="py-1.5 text-right">Score</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <Row key={entry.rank} entry={entry} />
              ))}
            </tbody>
            {showYou && (
              <tfoot className="border-t-3 border-dashed border-ink">
                <Row entry={you} />
              </tfoot>
            )}
          </table>
        )}
        {entries !== null && (
          <Button
            size="sm"
            className="mt-4"
            disabled={busy || mine === null}
            onClick={() =>
              mine && void share({ kind: 'rank', rank: mine.rank, score: mine.score, displayName: mine.displayName })
            }
          >
            Share my rank
          </Button>
        )}
      </div>
      {dialog}
    </AppWindow>
  );
}
