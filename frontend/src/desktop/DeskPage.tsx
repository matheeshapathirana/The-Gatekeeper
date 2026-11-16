import { useAuth } from '@/auth/AuthContext';
import { BrowserApp } from '@/browser/BrowserApp';
import { useBrowser } from '@/browser/useBrowser';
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

/**
 * The playable desk: picks a day, runs its clock and arrivals, and shows the end screen.
 * The desk itself stays mounted across days, so each new `dayStarted` resets it in place.
 */
export function DeskPage() {
  const flow = useDayFlow();
  const playing = flow.phase === 'playing';
  const clock = useDayClock(flow.rule, playing);
  useArrivals({ attemptId: flow.attemptId, rule: flow.rule, activeMs: clock.activeMs, running: playing });
  const { user } = useAuth();
  const browser = useBrowser();
  const browserOpen = browser.state.status !== 'closed';
  const incidentId = useOpenIncident();
  useLeaderboardStream();

  const showStart = flow.phase === 'idle' || flow.phase === 'starting';
  const showEnd = flow.phase === 'ended' && flow.day !== null;
  const day = flow.day ?? 1;

  return (
    <>
      {/* Behind an overlay the desk takes no focus, clicks or keys. */}
      <div inert={showStart || showEnd || incidentId !== null} className="contents">
        <DesktopShell secondsLeft={flow.rule ? clock.secondsLeft : undefined} browserOpen={browserOpen}>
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

      {showStart && (
        <DayStartScreen
          playerId={user?.id ?? null}
          starting={flow.phase === 'starting'}
          error={flow.startError}
          onStart={(picked) => void flow.start(picked)}
        />
      )}
      {showEnd && (
        <DayEndScreen
          day={day}
          attemptId={flow.attemptId}
          summary={flow.summary}
          error={flow.finishError}
          onRetryFinish={flow.retryFinish}
          onReplay={() => void flow.start(day)}
          onNextDay={() => void flow.start(day + 1)}
          onBack={flow.backToOffice}
        />
      )}
    </>
  );
}
