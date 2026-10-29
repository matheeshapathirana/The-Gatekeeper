import { cn } from '@/lib/utils';
import { formatClock } from './formatClock';

export interface HudProps {
  day: number | null;
  /** Seconds left on the day clock. */
  secondsLeft: number;
  score: number;
  /** 0 to 100. */
  breach: number;
  unread: number;
}

const pill =
  'flex items-center gap-2 rounded-full border-3 border-ink bg-white px-3.5 py-1.5 shadow-mark';
const label = 'text-[13px] font-extrabold text-muted';
const value = 'font-mono text-[16px] font-bold';

export function Hud({ day, secondsLeft, score, breach, unread }: HudProps) {
  return (
    <header className="relative z-50 flex flex-wrap items-center gap-3 border-b-3 border-ink bg-sun px-4 py-3 sm:px-6">
      <span className="mr-auto font-display text-[26px] leading-none text-ink">THE GATEKEEPER</span>

      <span className={pill}>
        <span className={label}>DAY</span>
        <span className={value} data-testid="hud-day">
          {day ?? '–'}
        </span>
      </span>

      <span className={pill} role="timer" aria-label="Day clock">
        <span className={value}>{formatClock(secondsLeft)}</span>
        <span className={label}>left</span>
      </span>

      <span className={pill}>
        <span className={label}>SCORE</span>
        <span className={value} data-testid="hud-score">
          {score.toLocaleString('en-US')}
        </span>
      </span>

      <span className={pill}>
        <span className={label}>INBOX</span>
        <span className={value} data-testid="hud-unread">
          {unread}
        </span>
      </span>

      <span className={pill}>
        <span className={label}>BREACH</span>
        <span
          role="meter"
          aria-label="Breach"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={breach}
          className="h-[12px] w-[100px] overflow-hidden rounded-full border-2 border-ink bg-[#e4e4ee]"
        >
          <span
            className={cn('block h-full transition-all duration-300', breach >= 70 ? 'bg-alarm' : 'bg-mint')}
            style={{ width: `${breach}%` }}
          />
        </span>
        <span className={value}>{breach}%</span>
      </span>
    </header>
  );
}
