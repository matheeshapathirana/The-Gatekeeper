import dotGreen from '@/assets/desk/dot-green.svg';
import dotRed from '@/assets/desk/dot-red.svg';
import dotWhite from '@/assets/desk/dot-white.svg';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface WindowBarProps {
  title: string;
  /** `sun` for a window that has focus, `paper` for one that does not. */
  tone?: 'sun' | 'paper';
  /** The red dot becomes the close button. */
  onClose?: () => void;
  /** Anything pinned to the right of the title, such as the "3 NEW" pill. */
  aside?: ReactNode;
}

/** A window's title bar: the three dots, then the title in Lilita One. */
export function WindowBar({ title, tone = 'sun', onClose, aside }: WindowBarProps) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center gap-2 border-b-4 border-ink px-4 py-2.5',
        tone === 'sun' ? 'bg-sun' : 'bg-paper',
      )}
    >
      {onClose ? (
        <button
          type="button"
          aria-label={`Close ${title}`}
          onClick={onClose}
          className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal"
        >
          <img src={dotRed} alt="" width={14} height={14} />
        </button>
      ) : (
        <img src={dotRed} alt="" width={14} height={14} className="shrink-0" />
      )}
      <img src={dotWhite} alt="" width={14} height={14} className="shrink-0" />
      <img src={dotGreen} alt="" width={14} height={14} className="shrink-0" />
      <span className="ml-2 min-w-0 flex-1 truncate font-display text-[18px] leading-none text-ink">{title}</span>
      {aside}
    </div>
  );
}

export interface AppWindowProps {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  /** No title bar and no padding: the app draws its own chrome edge to edge. `title` still names the region. */
  bare?: boolean;
  className?: string;
}

/** A titled window on the desktop. Apps (Browser, Rulebook, Leaderboard) render inside one. */
export function AppWindow({ title, children, onClose, bare = false, className }: AppWindowProps) {
  return (
    <section
      aria-label={title}
      className={cn(
        'flex min-h-0 flex-col overflow-hidden rounded-2xl border-4 border-ink bg-paper shadow-card',
        className,
      )}
    >
      {!bare && <WindowBar title={title} onClose={onClose} />}
      <div className={cn('min-h-0 flex-1', bare ? 'flex overflow-hidden' : 'overflow-auto p-4')}>{children}</div>
    </section>
  );
}
