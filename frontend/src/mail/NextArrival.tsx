import { formatClock } from '@/desktop/formatClock';

export interface NextArrivalProps {
  /** Seconds until the next email, or null once every email of the day has arrived. */
  secondsToNext: number | null;
  /** How far through the wait we are, 0 to 1. */
  progress: number;
  decided: number;
  total: number;
}

/** Under the inbox: the wait for the next email and how many are decided. */
export function NextArrival({ secondsToNext, progress, decided, total }: NextArrivalProps) {
  const percent = Math.round(progress * 100);

  return (
    <div className="flex shrink-0 flex-col gap-2 border-t-3 border-ink bg-white px-4 pb-4 pt-3.5">
      <div className="flex items-baseline justify-between text-[14px]">
        <span className="font-extrabold text-ink">
          {secondsToNext === null ? 'All emails have arrived' : 'Next email arriving…'}
        </span>
        {secondsToNext !== null && <span className="font-mono font-bold text-royal">{formatClock(secondsToNext)}</span>}
      </div>
      <div
        role="progressbar"
        aria-label="Next email"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-3 overflow-hidden rounded-full border-2 border-ink bg-[#eeeef4]"
      >
        <span className="block h-full bg-royal transition-[width] duration-1000 ease-linear" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-[12px] font-bold text-muted">
        {decided} of {total} emails decided today
      </p>
    </div>
  );
}
