import { cn } from '@/lib/utils';

export interface FuseTimerProps {
  expiresInMs: number;
  totalDurationMs?: number;
  attemptsLeft?: number;
  maxAttempts?: number;
  className?: string;
}

function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function FuseTimer({
  expiresInMs,
  totalDurationMs = 5 * 60 * 1000,
  attemptsLeft = 5,
  maxAttempts = 5,
  className,
}: FuseTimerProps) {
  const percent = Math.max(0, Math.min(100, (expiresInMs / totalDurationMs) * 100));

  return (
    <div className={cn('flex flex-wrap items-center justify-center gap-3 select-none', className)}>
      {/* Fuse timer pill */}
      <div className="flex items-center gap-2.5 rounded-full border-3 border-ink bg-white py-1.5 pl-3 pr-4 shadow-[3px_3px_0px_0px_#1b1b2f]">
        {/* Bomb icon */}
        <div aria-hidden="true" className="relative size-[34px] shrink-0">
          <svg viewBox="0 0 36 36" className="size-full overflow-visible">
            {/* Spark */}
            <path
              d="M 23 4 L 25 1 M 27 6 L 31 5 M 24 9 L 28 11"
              stroke="#ff4d4d"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="25" cy="5" r="2" fill="#ffd23f" />

            {/* Fuse wire */}
            <path
              d="M 19 12 Q 22 8 24 5"
              fill="none"
              stroke="#1b1b2f"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {/* Bomb cap */}
            <rect
              x="15"
              y="10"
              width="8"
              height="4"
              rx="1.5"
              fill="#5b5b73"
              stroke="#1b1b2f"
              strokeWidth="2"
            />

            {/* Bomb body */}
            <circle
              cx="19"
              cy="23"
              r="11"
              fill="#1b1b2f"
              stroke="#1b1b2f"
              strokeWidth="1.5"
            />
            {/* Bomb highlight */}
            <ellipse
              cx="16"
              cy="19"
              rx="3"
              ry="2"
              fill="white"
              opacity="0.3"
              transform="rotate(-30 16 19)"
            />
          </svg>
        </div>

        {/* Fuse progress bar */}
        <div className="h-[10px] w-[90px] sm:w-[110px] overflow-hidden rounded-full border-2 border-ink bg-[#e4e4ee]">
          <div
            className="h-full bg-alarm transition-all duration-500 ease-linear"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* Countdown */}
        <span className="font-mono text-[16px] sm:text-[18px] font-bold text-ink">
          {formatClock(expiresInMs)}
        </span>
      </div>

      {/* Attempts pill */}
      <div className="flex items-center gap-1.5 rounded-full border-3 border-ink bg-white px-3.5 py-2.5 shadow-[3px_3px_0px_0px_#1b1b2f]">
        <span className="font-body text-[13px] font-extrabold text-muted">TRIES</span>
        <div className="flex items-center gap-1.5">
          {Array.from({ length: maxAttempts }).map((_, index) => {
            const isRemaining = index < attemptsLeft;
            return (
              <div
                key={index}
                className={cn(
                  'size-[14px] rounded-full border-2 border-ink transition-colors',
                  isRemaining ? 'bg-alarm' : 'bg-white',
                )}
                title={isRemaining ? 'Attempt available' : 'Attempt used'}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
