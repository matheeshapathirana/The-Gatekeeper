import { useState } from 'react';
import type { DaySummary } from '@/api/game';
import { useAuth } from '@/auth/AuthContext';
import { useArrivals } from '@/game/useArrivals';
import { useDayClock } from '@/game/useDayClock';
import { useDayFlow } from '@/game/useDayFlow';
import { MailApp } from '@/mail/MailApp';
import { DayEndScreen } from './DayEndScreen';
import { DayStartScreen } from './DayStartScreen';
import { DesktopShell } from './DesktopShell';

/**
 * The playable desk: picks a day, runs its clock and arrivals, and shows the end screen.
 * The desk itself stays mounted across days, so each new `dayStarted` resets it in place.
 */
export function DeskPage() {
  const { user, logout } = useAuth();
  const flow = useDayFlow();
  const playing = flow.phase === 'playing';
  const clock = useDayClock(flow.rule, playing);
  useArrivals({ attemptId: flow.attemptId, rule: flow.rule, activeMs: clock.activeMs, running: playing });

  // Starting a day clears the flow's day and summary. A start from the report (replay, next day) keeps
  // that report on screen until the new day begins, instead of flashing the whole office in between.
  const [report, setReport] = useState<{ day: number; summary: DaySummary | null } | null>(null);
  const startingFromReport = flow.phase === 'starting' && report !== null;

  const showStart = flow.phase === 'idle' || (flow.phase === 'starting' && report === null);
  const showEnd = (flow.phase === 'ended' && flow.day !== null) || startingFromReport;
  const day = startingFromReport ? report.day : (flow.day ?? 1);
  const summary = startingFromReport ? report.summary : flow.summary;

  const startFromOffice = (picked: number) => {
    setReport(null);
    void flow.start(picked);
  };
  const startFromReport = (picked: number) => {
    setReport({ day, summary: flow.summary });
    void flow.start(picked);
  };

  return (
    <>
      {/* Behind an overlay the desk takes no focus, clicks or keys. */}
      <div inert={showStart || showEnd} className="contents">
        <DesktopShell secondsLeft={flow.rule ? clock.secondsLeft : undefined}>
          {/* While `ending`, the last feedback card is still open and Esc must be able to close it. */}
          <MailApp shortcutsEnabled={playing || flow.phase === 'ending'} />
        </DesktopShell>
      </div>

      {showStart && (
        <DayStartScreen
          starting={flow.phase === 'starting'}
          error={flow.startError}
          onStart={startFromOffice}
          playerName={user?.displayName}
          onClockOut={() => void logout()}
        />
      )}
      {showEnd && (
        <DayEndScreen
          day={day}
          summary={summary}
          error={startingFromReport ? null : flow.finishError}
          starting={startingFromReport}
          onRetryFinish={flow.retryFinish}
          onReplay={() => startFromReport(day)}
          onNextDay={() => startFromReport(day + 1)}
          onBack={flow.backToOffice}
        />
      )}
    </>
  );
}
