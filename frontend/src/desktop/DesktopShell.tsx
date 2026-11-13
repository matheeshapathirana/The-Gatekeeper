import { useState, type ReactNode } from 'react';
import { Hud } from './Hud';
import { Leaderboard } from './Leaderboard';
import { Rulebook } from './Rulebook';
import { StatusBar } from './StatusBar';
import { unreadCount, useHudState } from './useHudState';

export interface DesktopShellProps {
  /** Seconds left on the day clock; defaults to the day's full length. */
  secondsLeft?: number;
  /** The app windows (Inbox, Browser, ...). */
  children?: ReactNode;
}

type Panel = 'rulebook' | 'leaderboard' | null;

const PANEL_BUTTON = 'border-l-3 border-t-3 border-ink bg-sun px-5 font-mono text-[13px] font-bold text-ink';

/** HUD on top, app windows in the middle, status bar at the bottom. */
export function DesktopShell({ secondsLeft, children }: DesktopShellProps) {
  const hud = useHudState();
  // One side panel at a time: opening one closes the other.
  const [panel, setPanel] = useState<Panel>(null);
  const toggle = (next: Exclude<Panel, null>) => setPanel((open) => (open === next ? null : next));

  return (
    <div className="flex h-dvh flex-col bg-wall">
      <Hud
        day={hud.day}
        secondsLeft={secondsLeft ?? hud.clockSeconds}
        score={hud.score}
        breach={hud.breach}
        unread={unreadCount(hud)}
      />

      <main className="relative flex min-h-0 flex-1 gap-4 p-4">
        <div className="flex min-h-0 flex-1 flex-col gap-4">{children}</div>
        {panel !== null && (
          <aside className="w-full max-w-[460px] shrink-0">
            {panel === 'rulebook' ? (
              <Rulebook onClose={() => setPanel(null)} />
            ) : (
              <Leaderboard onClose={() => setPanel(null)} />
            )}
          </aside>
        )}
      </main>

      <div className="flex items-stretch">
        <div className="min-w-0 flex-1">
          <StatusBar />
        </div>
        <button
          type="button"
          aria-pressed={panel === 'leaderboard'}
          onClick={() => toggle('leaderboard')}
          className={PANEL_BUTTON}
        >
          Leaderboard
        </button>
        <button type="button" aria-pressed={panel === 'rulebook'} onClick={() => toggle('rulebook')} className={PANEL_BUTTON}>
          Rulebook
        </button>
      </div>
    </div>
  );
}
