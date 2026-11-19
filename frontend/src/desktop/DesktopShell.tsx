import { useState, type ReactNode } from 'react';
import { Achievements } from './Achievements';
import { DAY_TOPICS } from './DayStartScreen';
import { Dock } from './Dock';
import { Hud } from './Hud';
import { Leaderboard } from './Leaderboard';
import { Rulebook } from './Rulebook';
import { StatusBar } from './StatusBar';
import { unreadCount, useHudState } from './useHudState';

export interface DesktopShellProps {
  /** Seconds left on the day clock; defaults to the day's full length. */
  secondsLeft?: number;
  /** True while the Browser is open, so the dock can show it. */
  browserOpen?: boolean;
  /** Shows the HUD's Pause button; called when it is pressed. */
  onPause?: () => void;
  /** The app windows (Inbox, Browser, ...). */
  children?: ReactNode;
}

type Panel = 'rulebook' | 'leaderboard' | 'achievements' | null;

/** HUD on top, app windows on the striped wall, then the hint bar and the dock. */
export function DesktopShell({ secondsLeft, browserOpen = false, onPause, children }: DesktopShellProps) {
  const hud = useHudState();
  // One side panel at a time: opening one closes the others.
  const [panel, setPanel] = useState<Panel>(null);
  const toggle = (next: Exclude<Panel, null>) => setPanel((open) => (open === next ? null : next));

  return (
    <div className="wall-stripes flex h-(--app-h) flex-col">
      <Hud
        day={hud.day}
        topic={hud.day === null ? undefined : DAY_TOPICS[hud.day - 1]}
        secondsLeft={secondsLeft ?? hud.clockSeconds}
        score={hud.score}
        lastDelta={hud.lastDelta}
        breach={hud.breach}
        onPause={onPause}
      />

      <main className="relative flex min-h-0 flex-1 gap-6 px-6 pb-2 pt-6">
        <div className="flex min-h-0 min-w-0 flex-1 gap-6">{children}</div>
        {panel !== null && (
          <aside className="flex w-full max-w-[460px] shrink-0 flex-col">
            {panel === 'rulebook' && <Rulebook onClose={() => setPanel(null)} />}
            {panel === 'leaderboard' && <Leaderboard onClose={() => setPanel(null)} />}
            {panel === 'achievements' && <Achievements onClose={() => setPanel(null)} />}
          </aside>
        )}
      </main>

      <div className="flex flex-col gap-3 px-6 pb-3 pt-2">
        <StatusBar />
        <Dock unread={unreadCount(hud)} browserOpen={browserOpen} panel={panel} onToggle={toggle} />
      </div>
    </div>
  );
}
