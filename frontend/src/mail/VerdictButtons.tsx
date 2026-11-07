import { Button } from '@/components/ui/button';
import { canDecide, decide } from './decide';
import type { InboxRow } from './inboxState';

/** "Your call": SAFE and REPORT PHISH. Disabled from the click until the server answers. */
export function VerdictButtons({ row }: { row: InboxRow }) {
  const disabled = !canDecide(row);

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-4">
        <span className="text-[17px] font-extrabold text-muted">Your call:</span>
        <Button variant="mint" size="default" className="w-auto px-11" disabled={disabled} onClick={() => decide(row, 'safe')}>
          SAFE
        </Button>
        <Button variant="alarm" size="default" className="w-auto px-9" disabled={disabled} onClick={() => decide(row, 'report')}>
          REPORT PHISH
        </Button>
      </div>
      {row.error && (
        <p role="alert" className="text-[14px] font-bold text-alarm-ink">
          {row.error}
        </p>
      )}
    </div>
  );
}
