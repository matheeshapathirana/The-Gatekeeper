import { Button } from '@/components/ui/button';
import { canDecide, decide } from './decide';
import type { InboxRow } from './inboxState';

const BIG = 'h-auto w-auto gap-3 rounded-[14px] border-[3.5px] py-3.5 pl-6 pr-[18px] text-[24px] leading-none';

function Key({ children }: { children: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-[26px] items-center justify-center rounded-[6px] border-2 border-ink bg-white font-mono text-[13px] font-bold shadow-[2px_2px_0_0_var(--ink)]"
    >
      {children}
    </span>
  );
}

/** "Your call, officer": SAFE and REPORT PHISH. Disabled from the click until the server answers. */
export function VerdictButtons({ row }: { row: InboxRow }) {
  const disabled = !canDecide(row);

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-4 border-t-3 border-ink bg-paper px-7 py-4">
      <div className="flex min-w-[260px] flex-1 flex-col gap-0.5">
        <span className="font-display text-[22px] leading-tight text-ink">YOUR CALL, OFFICER</span>
        <span className="text-[13px] font-bold text-muted">Inspect the sender and links before you decide.</span>
        {row.error && (
          <p role="alert" className="text-[14px] font-bold text-alarm-ink">
            {row.error}
          </p>
        )}
      </div>
      <Button variant="mint" className={BIG} disabled={disabled} onClick={() => decide(row, 'safe')}>
        SAFE <Key>S</Key>
      </Button>
      <Button variant="alarm" className={BIG} disabled={disabled} onClick={() => decide(row, 'report')}>
        REPORT PHISH <Key>R</Key>
      </Button>
    </div>
  );
}
