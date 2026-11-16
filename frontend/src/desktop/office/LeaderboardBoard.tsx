import { useId } from 'react';
import type { Leaderboard } from '@/api/game';
import { cn } from '@/lib/utils';

type LeaderboardEntry = Leaderboard['entries'][number];

// Rows on the board: the top of the list, then a gap and the player's own row when they rank lower.
const SHOWN = 5;

const MEDALS: Record<number, string> = { 1: 'bg-sun', 2: 'bg-[#d9d9e3]', 3: 'bg-desk' };

export interface LeaderboardBoardProps {
  board: Leaderboard | null;
  failed: boolean;
}

/** The rows to pin up: the top five, or the top four, a gap and the player when they are further down. */
export function boardRows(board: Leaderboard): { top: LeaderboardEntry[]; you: LeaderboardEntry | null } {
  const yours = board.you ?? board.entries.find((entry) => entry.you) ?? null;
  if (!yours || yours.rank <= SHOWN) return { top: board.entries.slice(0, SHOWN), you: null };
  return { top: board.entries.slice(0, SHOWN - 1), you: yours };
}

function Row({ entry }: { entry: LeaderboardEntry }) {
  return (
    <li
      className={cn(
        'flex items-center gap-3 rounded-[12px] px-2.5 py-2',
        entry.you ? 'border-3 border-ink bg-sun shadow-mark' : 'border-b-2 border-ink/15',
      )}
    >
      <span
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-[16px] leading-none text-ink',
          MEDALS[entry.rank] ?? 'bg-white',
        )}
      >
        {entry.rank}
      </span>
      <span className="min-w-0 flex-1 truncate text-[17px] font-extrabold text-ink">
        {entry.displayName}
        {entry.you && ' (YOU)'}
      </span>
      <span className="font-mono text-[16px] font-bold text-ink">{entry.score.toLocaleString('en-US')}</span>
    </li>
  );
}

/** The cork board: a pinned sheet with the top players by leaderboard score. */
export function LeaderboardBoard({ board, failed }: LeaderboardBoardProps) {
  const headingId = useId();
  const rows = board ? boardRows(board) : null;

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-[18px] border-3 border-ink bg-cork p-5 shadow-card ring-[10px] ring-desk-dark ring-inset sm:p-7"
    >
      <div className="relative -rotate-1 rounded-[4px] border-3 border-ink bg-white px-5 pb-5 pt-6 shadow-[5px_5px_0_0_var(--ink)]">
        <span
          aria-hidden="true"
          className="absolute -top-3 left-1/2 size-[22px] -translate-x-1/2 rounded-full border-2 border-ink bg-alarm shadow-[2px_2px_0_0_var(--ink)]"
        />
        <h2 id={headingId} className="font-display text-[30px] leading-none text-ink">
          LEADERBOARD
        </h2>
        <p className="mt-1 font-mono text-[12px] text-muted">Best score on each day, added up</p>

        <div className="mt-4">
          {failed ? (
            <p className="text-[15px] font-bold text-alarm-ink">Couldn't load the leaderboard</p>
          ) : !rows ? (
            <p role="status" className="text-[15px] text-muted">
              Loading…
            </p>
          ) : rows.top.length === 0 ? (
            <p className="text-[16px] font-bold text-ink">No one has cleared a day yet. Be the first!</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {rows.top.map((entry) => (
                  <Row key={entry.rank} entry={entry} />
                ))}
              </ol>
              {rows.you && (
                <>
                  <p aria-hidden="true" className="py-1 text-center font-display text-[20px] leading-none text-muted">
                    …
                  </p>
                  <ol>
                    <Row entry={rows.you} />
                  </ol>
                </>
              )}
              {!rows.top.some((entry) => entry.you) && !rows.you && (
                <p className="mt-3 text-[14px] text-muted">Pass a day to get on the board.</p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
