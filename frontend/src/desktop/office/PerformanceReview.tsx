import { useId } from 'react';
import type { Progress, Topic } from '@/api/game';
import { cn } from '@/lib/utils';
import { TOPIC_LABELS, TOPIC_ORDER, accuracy } from './topics';

export interface PerformanceReviewProps {
  topics: Progress['topics'];
  /** The topic to flag as WEAKEST, if any. */
  focus: Topic | null;
}

function barColour(value: number, weakest: boolean) {
  if (weakest || value < 0.6) return 'bg-alarm';
  return value < 0.8 ? 'bg-sun' : 'bg-mint';
}

/** The clipboard: how often the player gets each kind of red flag right, across all of their days. */
export function PerformanceReview({ topics, focus }: PerformanceReviewProps) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="@container relative pt-4">
      {/* The clipboard's metal clip. */}
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-0 z-10 h-8 w-[120px] -translate-x-1/2 rounded-[8px] border-3 border-ink bg-[#8a8aa3]"
      />
      <div className="flex flex-col gap-3 rounded-[18px] border-3 border-ink bg-white px-5 pb-5 pt-7 shadow-card sm:px-6">
        <h2 id={headingId} className="font-display text-[22px] leading-tight text-ink">
          PERFORMANCE REVIEW
          <span className="block font-body text-[15px] font-extrabold text-muted @md:inline">
            <span className="hidden @md:inline"> · </span>accuracy per red flag
          </span>
        </h2>

        <ul className="flex flex-col gap-2.5">
          {TOPIC_ORDER.map((topic) => {
            const entry = topics.find((t) => t.topic === topic) ?? { correct: 0, decided: 0 };
            const value = accuracy(entry);
            const percent = value === null ? 0 : Math.round(value * 100);
            const weakest = topic === focus;
            const label = TOPIC_LABELS[topic];

            return (
              <li key={topic} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 @md:grid-cols-[minmax(0,9.5rem)_1fr_8.5rem]">
                <span className={cn('text-[15px] font-bold', value === null ? 'text-muted' : 'text-ink')}>{label}</span>
                <span
                  role="meter"
                  aria-label={`${label} accuracy`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  aria-valuetext={value === null ? 'not played yet' : `${percent}%, ${entry.correct} of ${entry.decided} right`}
                  className="order-last col-span-2 h-[16px] overflow-hidden rounded-full border-2 border-ink bg-[#e4e4ee] @md:order-none @md:col-span-1"
                >
                  {value !== null && (
                    <span className={cn('block h-full', barColour(value, weakest))} style={{ width: `${percent}%` }} />
                  )}
                </span>
                <span className="flex items-center gap-2">
                  <span className={cn('font-mono text-[14px] font-bold', value === null ? 'text-muted' : 'text-ink')}>
                    {value === null ? 'not yet' : `${percent}%`}
                  </span>
                  {weakest && (
                    <span className="rounded-full border-2 border-ink bg-alarm px-2 py-0.5 text-[11px] font-extrabold tracking-[0.06em] text-ink">
                      WEAKEST
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
