import { Button } from '@/components/ui/button';
import { gameBus } from '@/events/gameBus';
import type { InboxRow } from './inboxState';

// The server rejects anything outside this range (docs/03 §8).
const MAX_SECONDS = 3600;

/** "Your call": SAFE and REPORT PHISH. Disabled from the click until the server answers. */
export function VerdictButtons({ row }: { row: InboxRow }) {
  const disabled = row.verdict !== null || row.openedAt === null;

  function decide(verdict: 'safe' | 'report') {
    if (row.openedAt === null) return;
    // The wall clock can jump, so clamp rather than trust the difference.
    const seconds = Math.min(MAX_SECONDS, Math.max(0, (Date.now() - row.openedAt) / 1000));
    gameBus.emit('verdictGiven', { scenarioId: row.scenario.id, verdict, seconds });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-4">
        <span className="text-[17px] font-extrabold text-muted">Your call:</span>
        <Button variant="mint" size="default" className="w-auto px-11" disabled={disabled} onClick={() => decide('safe')}>
          SAFE
        </Button>
        <Button variant="alarm" size="default" className="w-auto px-9" disabled={disabled} onClick={() => decide('report')}>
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
