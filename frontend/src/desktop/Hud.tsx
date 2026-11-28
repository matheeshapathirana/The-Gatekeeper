import { useState } from 'react';
import clockIcon from '@/assets/desk/clock-icon.svg';
import { isMuted, setMuted } from '@/audio/sfx';
import { cn } from '@/lib/utils';
import { formatClock } from './formatClock';

export interface HudProps {
  day: number | null;
  /** The day's topic, shown under the day number. */
  topic?: string;
  /** Seconds left on the day clock. */
  secondsLeft: number;
  score: number;
  /** Points the last decision earned or cost; the chip only shows for a gain. */
  lastDelta?: number;
  /** 0 to 100. */
  breach: number;
  /** When given, a Pause button shows beside the clock. */
  onPause?: () => void;
}

const pill = 'flex items-center gap-2.5 rounded-xl border-3 border-ink bg-white py-2 pl-3.5 pr-4 shadow-mark';
const label = 'text-[12px] font-extrabold text-muted';
const value = 'font-display text-[24px] leading-none text-ink';

/** Breach colour: yellow while it is low, orange as it climbs, red near a breach. */
function breachColour(breach: number): { bar: string; text: string } {
  if (breach >= 70) return { bar: 'bg-alarm', text: 'text-alarm' };
  if (breach >= 35) return { bar: 'bg-orange', text: 'text-orange' };
  return { bar: 'bg-sun', text: 'text-ink' };
}

export function Hud({ day, topic, secondsLeft, score, lastDelta = 0, breach, onPause }: HudProps) {
  const colour = breachColour(breach);
  const [muted, setMutedState] = useState(isMuted);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
  };

  return (
    <header className="relative z-50 flex min-h-[76px] flex-wrap items-center gap-x-[18px] gap-y-2 border-b-4 border-ink bg-paper px-6 py-3">
      <span
        aria-hidden="true"
        className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border-[2.5px] border-ink bg-sun font-display text-[24px] leading-none text-ink"
      >
        G
      </span>

      <div className="flex flex-col">
        <span className="font-display text-[24px] leading-none text-ink">
          DAY{' '}
          <span data-testid="hud-day">{day ?? '–'}</span>
        </span>
        {topic && <span className="text-[12px] font-extrabold text-muted">{topic}</span>}
      </div>

      <span className="ml-auto" />

      <span className={pill} role="timer" aria-label="Day clock">
        <img src={clockIcon} alt="" width={24} height={24} />
        <span className={label}>SHIFT</span>
        <span className={value}>{formatClock(secondsLeft)}</span>
      </span>

      {onPause && (
        <button
          type="button"
          onClick={onPause}
          aria-label="Pause"
          className="flex items-center gap-2 rounded-xl border-3 border-ink bg-sun px-4 py-2.5 font-display text-[16px] leading-none text-ink shadow-mark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <span aria-hidden="true" className="flex gap-[3px]">
            <span className="h-4 w-[5px] rounded-sm bg-ink" />
            <span className="h-4 w-[5px] rounded-sm bg-ink" />
          </span>
          PAUSE
        </button>
      )}

      <button
        type="button"
        onClick={toggleMute}
        aria-pressed={muted}
        aria-label={muted ? 'Unmute audio' : 'Mute audio'}
        title={muted ? 'Unmute audio' : 'Mute audio'}
        className={cn(
          'flex items-center gap-2 rounded-xl border-3 border-ink px-3.5 py-2.5 font-display text-[16px] leading-none shadow-mark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink',
          muted ? 'bg-[#eeeef4] text-muted' : 'bg-white text-ink',
        )}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
          {muted ? (
            <>
              <line x1="22" y1="9" x2="16" y2="15" />
              <line x1="16" y1="9" x2="22" y2="15" />
            </>
          ) : (
            <>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </>
          )}
        </svg>
        {muted ? 'MUTED' : 'SOUND'}
      </button>

      <span className={pill}>
        <span className={label}>SCORE</span>
        <span className={value} data-testid="hud-score">
          {score.toLocaleString('en-US')}
        </span>
        {lastDelta > 0 && (
          <span
            data-testid="hud-delta"
            className="rounded-full border-2 border-ink bg-mint px-2.5 py-1 font-display text-[12px] leading-none text-ink"
          >
            +{lastDelta}
          </span>
        )}
      </span>

      <span className={cn(pill, 'py-2.5')}>
        <span className={label}>BREACH</span>
        <span
          role="meter"
          aria-label="Breach"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={breach}
          className="flex h-[22px] w-[220px] overflow-hidden rounded-full border-[2.5px] border-ink bg-[#eeeef4]"
        >
          <span className={cn('block h-full transition-all duration-300', colour.bar)} style={{ width: `${breach}%` }} />
        </span>
        <span className={cn('font-display text-[22px] leading-none', colour.text)}>{breach}%</span>
      </span>
    </header>
  );
}
