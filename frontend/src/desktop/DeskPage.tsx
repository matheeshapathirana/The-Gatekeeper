import { useState } from 'react';
import type { DaySummary } from '@/api/game';
import { useAuth } from '@/auth/AuthContext';
import { BrowserApp } from '@/browser/BrowserApp';
import { useBrowser } from '@/browser/useBrowser';
import { useSfx } from '@/audio/useSfx';
import { useArrivals } from '@/game/useArrivals';
import { useDayClock } from '@/game/useDayClock';
import { useDayFlow } from '@/game/useDayFlow';
import { useLeaderboardStream } from '@/game/useLeaderboardStream';
import { MailApp } from '@/mail/MailApp';
import { LockScreen } from '@/ransomware/LockScreen';
import { useOpenIncident } from '@/ransomware/useOpenIncident';
import { DayEndScreen } from './DayEndScreen';
import { DayStartScreen } from './DayStartScreen';
import { DesktopShell } from './DesktopShell';
import { PauseDialog } from './PauseDialog';

/**
 * The playable desk: picks a day, runs its clock and arrivals, and shows the end screen.
 * The desk itself stays mounted across days, so each new `dayStarted` resets it in place.
 */
export function DeskPage() {
  const { user, logout } = useAuth();
  const flow = useDayFlow();
  const inPlay = flow.phase === 'playing';
  // A pause only means something mid-day; it lapses on its own when the day ends or another begins.
  const [pausedByPlayer, setPausedByPlayer] = useState(false);
  const paused = inPlay && pausedByPlayer;
  const playing = inPlay && !paused;
  const clock = useDayClock(flow.rule, playing);
  useArrivals({ attemptId: flow.attemptId, rule: flow.rule, activeMs: clock.activeMs, running: playing });
  const browser = useBrowser();
  const browserOpen = browser.state.status !== 'closed';
  const incidentId = useOpenIncident();
  useLeaderboardStream();
  useSfx();

  // Starting a day clears the flow's day and summary. A start from the report (replay, next day) keeps
  // that report on screen until the new day begins, instead of flashing the whole office in between.
  const [report, setReport] = useState<{ day: number; summary: DaySummary | null; attemptId: string | null } | null>(null);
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
    setReport({ day, summary: flow.summary, attemptId: flow.attemptId });
    void flow.start(picked);
  };

  return (
    <>
      {/* Behind an overlay the desk takes no focus, clicks or keys. */}
      <div inert={showStart || showEnd || paused || incidentId !== null} className="contents">
        <DesktopShell
          secondsLeft={flow.rule ? clock.secondsLeft : undefined}
          browserOpen={browserOpen}
          onPause={inPlay && incidentId === null ? () => setPausedByPlayer(true) : undefined}
        >
          {/* The browser takes the Inbox's place; the Inbox stays mounted underneath so it keeps its rows. */}
          <div hidden={browserOpen} className={browserOpen ? undefined : 'contents'}>
            {/* While `ending`, the last feedback card is still open and Esc must be able to close it. */}
            <MailApp
              shortcutsEnabled={(playing || flow.phase === 'ending') && !browserOpen && incidentId === null}
              schedule={flow.rule ? { ...flow.rule, activeMs: clock.activeMs } : null}
            />
          </div>
          {browser.state.status !== 'closed' && (
            <BrowserApp state={browser.state} playerEmail={user?.email ?? 'you@ravenmoor.com'} onClose={browser.close} />
          )}
        </DesktopShell>
      </div>

      {/* Keyed by incident: the lock screen's hook does not reset when the id changes. */}
      {incidentId !== null && <LockScreen key={incidentId} incidentId={incidentId} />}

      {paused && incidentId === null && <PauseDialog
          onResume={() => setPausedByPlayer(false)}
          onExit={() => {
            setPausedByPlayer(false);
            flow.exitDay();
          }}
        />}

      {showStart && (
        <DayStartScreen
          playerId={user?.id ?? null}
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
          attemptId={startingFromReport ? report.attemptId : flow.attemptId}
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
