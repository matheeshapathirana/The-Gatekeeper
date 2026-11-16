import type { Progress } from '@/api/game';
import { cn } from '@/lib/utils';

type DayProgress = Progress['days'][number];

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI'];

export interface ShiftCalendarProps {
  headingId: string;
  topics: string[];
  days: Pick<DayProgress, 'day' | 'passed' | 'bestScore'>[];
  /** How many of `days` are passed. */
  cleared: number;
  unlockedDay: number;
  disabled: boolean;
  onPick(day: number): void;
}

function Padlock() {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 40" className="h-[38px] w-[34px]">
      <path d="M9 18 V12 a9 9 0 0 1 18 0 V18" fill="none" stroke="var(--ink)" strokeWidth="3.5" strokeLinecap="round" />
      <rect x="3" y="17" width="30" height="21" rx="5" fill="#8a8aa3" stroke="var(--ink)" strokeWidth="3" />
      <circle cx="18" cy="27" r="3" fill="var(--ink)" />
    </svg>
  );
}

/** The wall calendar: one tile per day of the week, stamped when passed and padlocked until unlocked. */
export function ShiftCalendar({ headingId, topics, days, cleared, unlockedDay, disabled, onPick }: ShiftCalendarProps) {
  return (
    <section aria-labelledby={headingId} className="relative">
      {/* Binder rings along the top edge. */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-3.5 left-0 right-0 z-10 flex justify-around px-10">
        {WEEKDAYS.concat('').map((_, index) => (
          <span key={index} className="h-8 w-3 rounded-full border-3 border-ink bg-[#8a8aa3]" />
        ))}
      </div>

      <div className="overflow-hidden rounded-[20px] border-3 border-ink bg-paper shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-3 border-ink bg-alarm px-5 pb-3.5 pt-5 sm:px-7">
          <h2 id={headingId} className="font-display text-[30px] leading-none text-paper sm:text-[34px]">
            THIS WEEK'S SHIFTS
          </h2>
          <span className="rounded-full border-2 border-ink bg-paper px-3 py-1 text-[14px] font-extrabold text-ink">
            {cleared} of {days.length} days cleared
          </span>
        </div>

        <ul className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:p-5 lg:grid-cols-5">
          {days.map(({ day, passed, bestScore }) => {
            const topic = topics[day - 1];
            const locked = day > unlockedDay;
            const next = day === unlockedDay && !passed;
            const status = locked
              ? 'locked'
              : passed
                ? `passed, best ${bestScore?.toLocaleString('en-US')} points, play again`
                : 'up next';

            return (
              <li key={day} className={cn(day === 5 && 'col-span-2 sm:col-span-1')}>
                <button
                  type="button"
                  aria-label={`Day ${day}, ${topic}, ${status}`}
                  disabled={locked || disabled}
                  onClick={() => onPick(day)}
                  className={cn(
                    'group relative flex h-full min-h-[200px] w-full flex-col items-start rounded-[14px] border-3 p-3.5 text-left transition-[translate,box-shadow] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal focus-visible:ring-offset-2',
                    locked && 'border-muted/50 bg-[#d5d5e0] text-muted',
                    !locked && 'border-ink text-ink shadow-shadow enabled:hover:translate-x-[5px] enabled:hover:translate-y-[5px] enabled:hover:shadow-none',
                    !locked && (next ? 'bg-sun outline-4 outline-offset-0 outline-royal' : 'bg-white'),
                    disabled && !locked && 'opacity-60',
                  )}
                >
                  <span className="font-mono text-[13px] font-bold tracking-[0.06em] opacity-80">{WEEKDAYS[day - 1]}</span>
                  <span className="mt-1 font-display text-[32px] leading-none uppercase">Day {day}</span>
                  <span className="mt-1.5 text-[15px] font-bold leading-snug">{topic}</span>

                  {next && (
                    <span className="absolute -right-2 -top-3 rotate-6 rounded-full border-2 border-ink bg-royal px-2.5 py-0.5 font-display text-[14px] text-white">
                      UP NEXT
                    </span>
                  )}

                  {passed && (
                    <span className="mt-auto flex -rotate-6 flex-col rounded-[8px] border-3 border-mint-ink px-2.5 py-1 text-mint-ink">
                      <span className="font-display text-[24px] leading-none">PASSED</span>
                      <span className="font-mono text-[13px] font-bold">{bestScore?.toLocaleString('en-US')} pts</span>
                    </span>
                  )}

                  {passed && (
                    <span className="mt-2 text-[12px] font-extrabold tracking-[0.06em] text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none">
                      PLAY AGAIN
                    </span>
                  )}

                  {locked && (
                    <span className="mt-auto flex w-full items-end justify-between">
                      <span className="rounded-full bg-paper/70 px-2.5 py-0.5 text-[12px] font-extrabold tracking-[0.08em]">
                        LOCKED
                      </span>
                      <Padlock />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
