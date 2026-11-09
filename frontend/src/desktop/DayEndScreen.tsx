import { useEffect, useId, useRef } from 'react';
import type { DaySummary } from '@/api/game';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DayDialog } from './DayDialog';
import { DAY_TOPICS } from './DayStartScreen';

const LAST_DAY = DAY_TOPICS.length;

const FAIL_REASONS: Record<NonNullable<DaySummary['failReason']>, string> = {
  breach: 'Ravenmoor has been breached.',
  ransomware: 'The files were never recovered.',
};

export interface DayEndScreenProps {
  day: number;
  summary: DaySummary | null;
  error: string | null;
  /** The next day (or a replay) is being started from this screen: every button waits. */
  starting?: boolean;
  onRetryFinish(): void;
  onReplay(): void;
  onNextDay(): void;
  onBack(): void;
}

function Stat({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div data-testid={testId} className="flex flex-col gap-1 rounded-[16px] border-3 border-ink bg-white px-5 py-4 shadow-shadow">
      <span className="text-[12px] font-extrabold tracking-[0.1em] text-muted">{label}</span>
      <span className="font-display text-[40px] leading-none text-ink">{value}</span>
    </div>
  );
}

/** The day report: passed or failed, the key numbers, and where to go next. */
export function DayEndScreen({
  day,
  summary,
  error,
  starting = false,
  onRetryFinish,
  onReplay,
  onNextDay,
  onBack,
}: DayEndScreenProps) {
  const headingId = useId();
  const card = useRef<HTMLDivElement>(null);
  const view = summary ? 'done' : error ? 'error' : 'loading';

  // Each change of content moves focus to its first button, or to the card while there is none
  // (also while starting disables them all, so focus never falls out of the dialog).
  useEffect(() => {
    const first = card.current?.querySelector<HTMLElement>('button:not([disabled])');
    (first ?? card.current)?.focus();
  }, [view, starting]);

  if (!summary) {
    return (
      <DayDialog ref={card} labelledBy={headingId} className="max-w-[600px]">
        <h2 id={headingId} className="font-display text-[44px] leading-none text-ink sm:text-[56px]">
          DAY {day} IS OVER
        </h2>
        {error ? (
          <>
            <p role="alert" className="text-[18px] font-bold text-alarm-ink">
              Couldn't save your result
            </p>
            <div className="flex flex-col gap-4 sm:flex-row">
              <Button onClick={onRetryFinish}>RETRY</Button>
              <Button variant="neutral" onClick={onBack}>
                BACK TO OFFICE
              </Button>
            </div>
          </>
        ) : (
          <p role="status" className="text-[18px] text-muted">
            Adding up your day…
          </p>
        )}
      </DayDialog>
    );
  }

  const passed = summary.status === 'passed';
  const hasNext = passed && day < LAST_DAY;
  const reason = summary.failReason ? FAIL_REASONS[summary.failReason] : null;

  return (
    <DayDialog ref={card} labelledBy={headingId} className="max-w-[720px]">
      <span
        className={cn(
          'flex w-fit items-center gap-2 rounded-full border-2 border-ink px-3.5 py-1.5 text-[14px] font-extrabold tracking-[0.06em] text-ink',
          passed ? 'bg-mint' : 'bg-alarm',
        )}
      >
        <span aria-hidden="true">{passed ? '✓' : '⚑'}</span>
        {passed ? 'DAY PASSED' : 'DAY FAILED'}
      </span>

      <div className="flex flex-col gap-1.5">
        <h2 id={headingId} className="font-display text-[44px] leading-none text-ink sm:text-[56px]">
          {passed ? 'SHIFT COMPLETE!' : 'SHIFT OVER'}
        </h2>
        <p className="text-[18px] text-muted">
          Day {day} · {DAY_TOPICS[day - 1]}
          {reason && (
            <>
              {' · '}
              <span className="font-bold text-alarm-ink">{reason}</span>
            </>
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat testId="score" label="SCORE" value={summary.score.toLocaleString('en-US')} />
        <Stat testId="correct" label="CORRECT" value={`${summary.correct} of ${summary.decided}`} />
        <Stat testId="missed" label="MISSED" value={String(summary.missed)} />
      </div>

      {/* The main action gets its own row; three labels this size do not fit side by side. */}
      <div className="flex flex-col gap-4">
        {hasNext && (
          <Button disabled={starting} onClick={onNextDay}>
            START DAY {day + 1}
          </Button>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Button variant={hasNext ? 'neutral' : 'default'} disabled={starting} onClick={onReplay}>
            RETRY DAY {day}
          </Button>
          <Button variant="neutral" disabled={starting} onClick={onBack}>
            BACK TO OFFICE
          </Button>
        </div>
      </div>
      {starting && (
        <p role="status" className="text-[16px] font-bold text-ink">
          Opening the inbox…
        </p>
      )}
    </DayDialog>
  );
}
