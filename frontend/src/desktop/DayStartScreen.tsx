import { useEffect, useId, useRef, useState } from 'react';
import { fetchProgress } from '@/api/game';
import { cn } from '@/lib/utils';
import { DayDialog } from './DayDialog';

export const DAY_TOPICS = ['Obvious scams', 'Lookalike links', 'Fake login pages', 'Attachments', 'Everything mixed'];

export interface DayStartScreenProps {
  starting: boolean;
  error: string | null;
  onStart: (day: number) => void;
}

/** The office: the week's five days, open up to the player's progress. Picking one starts it. */
export function DayStartScreen({ starting, error, onStart }: DayStartScreenProps) {
  const headingId = useId();
  // Day 1 is always open, so the screen is usable before (or without) the progress reply.
  const [unlockedDay, setUnlockedDay] = useState(1);
  const [progressFailed, setProgressFailed] = useState(false);
  const firstDay = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let live = true;
    fetchProgress().then(
      ({ unlockedDay: day }) => {
        if (live) setUnlockedDay(day);
      },
      () => {
        if (live) setProgressFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    firstDay.current?.focus();
  }, []);

  return (
    <DayDialog labelledBy={headingId} className="max-w-[960px]">
      <div className="flex flex-col gap-1.5">
        <h2 id={headingId} className="font-display text-[44px] leading-none text-ink sm:text-[56px]">
          YOUR WEEK
        </h2>
        <p className="text-[18px] text-muted">Spot the phishing emails before Ravenmoor gets breached.</p>
      </div>

      {progressFailed && <p className="text-[15px] font-bold text-alarm-ink">Couldn't load your progress</p>}

      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {DAY_TOPICS.map((topic, index) => {
          const day = index + 1;
          const locked = day > unlockedDay;
          const next = day === unlockedDay;
          const status = locked ? 'LOCKED' : next ? 'UP NEXT' : 'PLAY AGAIN';
          return (
            <li key={day}>
              <button
                ref={day === 1 ? firstDay : undefined}
                type="button"
                aria-label={`Day ${day}, ${topic}, ${status.toLowerCase()}`}
                disabled={locked || starting}
                onClick={() => onStart(day)}
                className={cn(
                  'flex h-full min-h-[180px] w-full flex-col items-start gap-1.5 rounded-[18px] border-3 p-4 text-left transition-[translate,box-shadow] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal focus-visible:ring-offset-2',
                  locked
                    ? 'border-muted/40 bg-letter-edge/50 text-muted'
                    : 'border-ink text-ink shadow-shadow hover:translate-x-[5px] hover:translate-y-[5px] hover:shadow-none',
                  !locked && (next ? 'bg-sun' : 'bg-white'),
                  starting && !locked && 'opacity-60',
                )}
              >
                <span className="font-display text-[28px] leading-none uppercase">Day {day}</span>
                <span className="text-[16px] font-bold">{topic}</span>
                <span
                  className={cn(
                    'mt-auto whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-extrabold tracking-[0.08em]',
                    locked && 'bg-letter-edge text-muted',
                    next && !locked && 'bg-royal text-white',
                    !next && !locked && 'bg-mint text-ink',
                  )}
                >
                  {status}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {starting && <p className="text-[16px] font-bold text-muted">Opening the inbox…</p>}
      {error && (
        <p role="alert" className="text-[16px] font-bold text-alarm-ink">
          {error}
        </p>
      )}
    </DayDialog>
  );
}
