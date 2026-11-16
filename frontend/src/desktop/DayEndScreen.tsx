import { useEffect, useId, useRef, useState } from 'react';
import { fetchAchievements, type AchievementsResponse, type DaySummary } from '@/api/game';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useShare } from '@/share/useShare';
import { DayDialog } from './DayDialog';
import { DayReport } from './DayReport';
import { DAY_TOPICS } from './DayStartScreen';

const LAST_DAY = DAY_TOPICS.length;

const FAIL_REASONS: Record<NonNullable<DaySummary['failReason']>, string> = {
  breach: 'Ravenmoor has been breached.',
  ransomware: 'The files were never recovered.',
};

export interface DayEndScreenProps {
  day: number;
  /** When given, the full report of this attempt is loaded under the numbers. */
  attemptId?: string | null;
  summary: DaySummary | null;
  error: string | null;
  /** The next day (or a replay) is being started from this screen: every button waits. */
  starting?: boolean;
  onRetryFinish(): void;
  onReplay(): void;
  onNextDay(): void;
  onBack(): void;
}

function Stat({
  label,
  value,
  note,
  testId,
  className,
}: {
  label: string;
  value: string;
  note?: string;
  testId: string;
  className?: string;
}) {
  return (
    <div
      data-testid={testId}
      className={cn('flex min-w-0 flex-1 flex-col gap-0.5 rounded-[14px] border-3 border-ink bg-white px-[18px] py-2 shadow-[4px_4px_0_0_var(--ink)]', className)}
    >
      <span className="text-[13px] font-extrabold text-muted">{label}</span>
      <span className="font-display text-[32px] leading-tight text-ink">{value}</span>
      {note && <span className="text-[13px] font-bold text-muted">{note}</span>}
    </div>
  );
}

/** The red or green stamp in the corner of the sheet. */
function Stamp({ passed }: { passed: boolean }) {
  return (
    <div
      className={cn(
        'flex shrink-0 rotate-[8deg] flex-col items-center rounded-xl border-[7px] px-5 pb-2 pt-1.5 leading-tight',
        passed ? 'border-mint text-mint' : 'border-alarm text-alarm',
      )}
    >
      <span className="font-display text-[44px] leading-none">{passed ? 'PASSED' : 'FAILED'}</span>
      <span className="font-mono text-[12px] font-bold">{passed ? 'RAVENMOOR IS SAFE (FOR NOW)' : 'RAVENMOOR IS BREACHED'}</span>
    </div>
  );
}

/** The day report: passed or failed, the key numbers, and where to go next. */
export function DayEndScreen({
  day,
  attemptId,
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
  const { share, busy, dialog } = useShare();
  // The achievements answer is kept with the attempt it was asked for, so a stale one is never shown.
  const [earned, setEarned] = useState<{ attemptId: string; response: AchievementsResponse } | null>(null);
  const status = summary?.status;

  // After a pass, ask which achievements this attempt unlocked. A failed request just means no banner.
  useEffect(() => {
    if (status !== 'passed' || !attemptId) return;
    let cancelled = false;
    fetchAchievements()
      .then((response) => {
        if (!cancelled) setEarned({ attemptId, response });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [attemptId, status]);

  // Only achievements first earned by this very attempt: a replay of an earned day shows nothing.
  const unlocked =
    earned && earned.attemptId === attemptId
      ? earned.response.achievements.filter((a) => a.earned && a.firstAttemptId === attemptId)
      : [];

  // Each change of content moves focus to the main action (marked `data-primary`), else to the first
  // button, else to the card while there is none.
  useEffect(() => {
    const target =
      card.current?.querySelector<HTMLElement>('[data-primary]:not([disabled])') ??
      card.current?.querySelector<HTMLElement>('button:not([disabled])');
    (target ?? card.current)?.focus();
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
    <>
      <DayDialog
        ref={card}
        labelledBy={headingId}
        overlayClassName="wall-stripes"
        className="max-w-[1200px] gap-3.5 rounded-[10px] border-4 bg-white shadow-[10px_10px_0_0_var(--ink)] sm:px-10 sm:py-[22px]"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 id={headingId} className="font-display text-[32px] leading-tight text-ink sm:text-[40px]">
              SHIFT REPORT · DAY {day}
            </h2>
            <p className="text-[16px] font-extrabold text-muted">
              {DAY_TOPICS[day - 1]}
              {reason && (
                <>
                  {' · '}
                  <span className="text-alarm-ink">{reason}</span>
                </>
              )}
            </p>
          </div>
          <Stamp passed={passed} />
        </div>

        <div className="flex flex-wrap gap-3.5">
          <Stat testId="score" label="SCORE" value={summary.score.toLocaleString('en-US')} className="bg-sticky" />
          <Stat testId="correct" label="CORRECT" value={`${summary.correct} of ${summary.decided}`} note={`${summary.total} emails in the day`} />
          <Stat
            testId="breach"
            label="BREACH METER"
            value={`${summary.breach}%`}
            note={passed ? 'survived, below 100%' : 'Ravenmoor was breached'}
            className="bg-[#fff1dc]"
          />
          <Stat testId="missed" label="MISSED" value={String(summary.missed)} note="never decided" />
        </div>

        {attemptId && <DayReport attemptId={attemptId} />}

        {earned && unlocked.length > 0 && (
          <ul className="flex flex-col gap-2">
            {unlocked.map((achievement) => (
              <li
                key={achievement.id}
                className="flex flex-wrap items-center gap-3 rounded-[14px] border-3 border-ink bg-sun px-4 py-2 shadow-[4px_4px_0_0_var(--ink)]"
              >
                <span className="font-display text-[22px] leading-none text-ink">
                  {`Achievement unlocked! ${achievement.title}`}
                </span>
                <Button
                  variant="neutral"
                  aria-label={`Share ${achievement.title}`}
                  className="ml-auto h-auto w-auto rounded-[14px] px-4 py-2 text-[16px] leading-none shadow-[3px_3px_0_0_var(--ink)]"
                  disabled={starting || busy}
                  onClick={() =>
                    void share({
                      kind: 'achievement',
                      achievement,
                      rank: earned.response.rank,
                      score: earned.response.leaderboardScore,
                      displayName: earned.response.displayName,
                    })
                  }
                >
                  SHARE
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-3.5">
          <Button variant="neutral" className="h-auto w-auto rounded-[14px] px-5 py-3 text-[18px] leading-none shadow-[3px_3px_0_0_var(--ink)]" disabled={starting} onClick={onBack}>
            BACK TO OFFICE
          </Button>
          <Button
            variant="neutral"
            data-primary={hasNext ? undefined : ''}
            className="h-auto w-auto rounded-[14px] px-5 py-3 text-[18px] leading-none shadow-[3px_3px_0_0_var(--ink)]"
            disabled={starting}
            onClick={onReplay}
          >
            {passed ? 'REPLAY' : 'RETRY'} DAY {day}
          </Button>
          <span className="ml-auto" />
          {hasNext && (
            <>
              <span className="text-[15px] font-extrabold text-royal">Day {day + 1} unlocked</span>
              <Button
                variant="mint"
                data-primary=""
                className="h-auto w-auto rounded-[14px] border-4 px-[34px] py-3.5 text-[28px] leading-none"
                disabled={starting}
                onClick={onNextDay}
              >
                START DAY {day + 1}
              </Button>
            </>
          )}
        </div>
        {starting && (
          <p role="status" className="text-[16px] font-bold text-ink">
            Opening the inbox…
          </p>
        )}
      </DayDialog>
      {dialog}
    </>
  );
}
