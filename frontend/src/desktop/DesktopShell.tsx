import { useState, type ReactNode } from 'react';
import { Hud } from './Hud';
import { Rulebook } from './Rulebook';
import { StatusBar } from './StatusBar';
import { unreadCount, useHudState } from './useHudState';

export interface DesktopShellProps {
  /** Seconds left on the day clock. Owned by the day clock (feat/day-clock-arrivals); defaults to the day's full length. */
  secondsLeft?: number;
  /** The app windows (Inbox, Browser, ...). */
  children?: ReactNode;
}

/** HUD on top, app windows in the middle, status bar at the bottom. */
export function DesktopShell({ secondsLeft, children }: DesktopShellProps) {
  const hud = useHudState();
  const [rulebookOpen, setRulebookOpen] = useState(false);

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
        {rulebookOpen && (
          <aside className="w-full max-w-[460px] shrink-0">
            <Rulebook onClose={() => setRulebookOpen(false)} />
          </aside>
        )}
      </main>

      <div className="flex items-stretch">
        <div className="min-w-0 flex-1">
          <StatusBar />
        </div>
        <button
          type="button"
          aria-pressed={rulebookOpen}
          onClick={() => setRulebookOpen((open) => !open)}
          className="border-l-3 border-t-3 border-ink bg-sun px-5 font-mono text-[13px] font-bold text-ink"
        >
          Rulebook
        </button>
      </div>
    </div>
  );
}
