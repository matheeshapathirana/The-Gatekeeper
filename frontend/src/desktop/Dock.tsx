import mailFlap from '@/assets/desk/mail-flap.svg';
import browserIcon from '@/assets/desk/browser-icon.svg';
import { cn } from '@/lib/utils';

export interface DockProps {
  unread: number;
  /** The Browser is open: it is reached from a link in an email, never from the dock. */
  browserOpen: boolean;
  panel: 'rulebook' | 'leaderboard' | 'achievements' | null;
  onToggle: (panel: 'rulebook' | 'leaderboard' | 'achievements') => void;
}

const label = 'text-[11px] font-extrabold leading-none';
const tile = 'relative size-11 shrink-0 rounded-xl border-3 border-ink';

/** The app dock: Email and Browser show what is open; Rulebook, Leaderboard and Achievements open the side panel. */
export function Dock({ unread, browserOpen, panel, onToggle }: DockProps) {
  return (
    <nav
      aria-label="Apps"
      className="mx-auto flex items-end gap-4 rounded-[18px] border-3 border-ink bg-paper px-[18px] py-2.5 shadow-[5px_5px_0_0_var(--ink)]"
    >
      <div className="flex flex-col items-center gap-1" aria-current={browserOpen ? undefined : 'true'}>
        <span className={cn(tile, 'bg-sun')}>
          <span className="absolute left-1.5 top-2.5 h-[18px] w-[26px] rounded-[3px] border-[2.5px] border-ink bg-white" />
          <img src={mailFlap} alt="" className="absolute left-1.5 top-2.5 h-2.5 w-6" />
          {unread > 0 && (
            <span
              data-testid="hud-unread"
              className="absolute -right-2 -top-3 flex size-5 items-center justify-center rounded-full border-[2.5px] border-ink bg-alarm font-display text-[11px] leading-none text-paper"
            >
              {unread}
            </span>
          )}
        </span>
        <span className={cn(label, 'text-ink')}>Email</span>
      </div>

      <div className="flex flex-col items-center gap-1" aria-current={browserOpen ? 'true' : undefined}>
        <img src={browserIcon} alt="" width={44} height={44} className="shrink-0" />
        <span className={cn(label, browserOpen ? 'text-ink' : 'text-muted')}>Browser</span>
      </div>

      <button
        type="button"
        aria-pressed={panel === 'rulebook'}
        onClick={() => onToggle('rulebook')}
        className="flex flex-col items-center gap-1 rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal"
      >
        <span aria-hidden="true" className={cn(tile, 'bg-mint')}>
          <span className="absolute left-[9px] top-1.5 h-[26px] w-5 rounded-[3px] border-[2.5px] border-ink bg-white" />
          <span className="absolute left-[13px] top-[13px] h-[2.5px] w-3 bg-ink" />
          <span className="absolute left-[13px] top-[19px] h-[2.5px] w-3 bg-ink" />
        </span>
        <span className={cn(label, panel === 'rulebook' ? 'text-ink' : 'text-muted')}>Rulebook</span>
      </button>

      <button
        type="button"
        aria-pressed={panel === 'leaderboard'}
        onClick={() => onToggle('leaderboard')}
        className="flex flex-col items-center gap-1 rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal"
      >
        <span aria-hidden="true" className={cn(tile, 'flex items-end justify-center gap-1 bg-orange pb-2')}>
          <span className="h-3 w-2 rounded-[2px] border-2 border-ink bg-white" />
          <span className="h-5 w-2 rounded-[2px] border-2 border-ink bg-white" />
          <span className="h-4 w-2 rounded-[2px] border-2 border-ink bg-white" />
        </span>
        <span className={cn(label, panel === 'leaderboard' ? 'text-ink' : 'text-muted')}>Leaderboard</span>
      </button>

      <button
        type="button"
        aria-pressed={panel === 'achievements'}
        onClick={() => onToggle('achievements')}
        className="flex flex-col items-center gap-1 rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal"
      >
        <span aria-hidden="true" className={cn(tile, 'bg-royal')}>
          <span className="absolute left-3 top-1.5 h-[18px] w-4 rounded-b-[8px] border-[2.5px] border-ink bg-sun" />
          <span className="absolute left-[19px] top-[24px] h-2 w-[2.5px] bg-ink" />
          <span className="absolute left-[13px] top-8 h-[3px] w-[16px] rounded-[1px] border-2 border-ink bg-sun" />
        </span>
        <span className={cn(label, panel === 'achievements' ? 'text-ink' : 'text-muted')}>Achievements</span>
      </button>
    </nav>
  );
}
