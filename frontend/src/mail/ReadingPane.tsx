import { WindowBar } from '@/desktop/AppWindow';
import { EmailBody } from './EmailBody';
import type { InboxRow } from './inboxState';
import { SenderLine } from './SenderLine';
import { VerdictButtons } from './VerdictButtons';

const WINDOW = 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border-4 border-ink bg-paper shadow-card';

/** The selected email in its own window: header, the letter itself and the verdict bar. */
export function ReadingPane({ row }: { row: InboxRow | null }) {
  if (!row) {
    return (
      <div className={WINDOW}>
        <WindowBar title="No email open" tone="paper" />
        <div className="flex flex-1 items-center justify-center px-10 py-7">
          <p className="text-[17px] font-bold text-muted">Pick an email to read.</p>
        </div>
      </div>
    );
  }

  const { scenario } = row;
  return (
    <div className={WINDOW}>
      <WindowBar title={scenario.subject} tone="paper" />
      <header className="flex shrink-0 flex-col gap-3 border-b-2 border-[#e4e0d0] px-7 pb-4 pt-5">
        <h2 className="font-display text-[28px] leading-tight text-ink">{scenario.subject}</h2>
        <SenderLine
          scenarioId={scenario.id}
          name={scenario.sender.name}
          address={scenario.sender.address}
          arrivedAt={row.arrivedAt}
        />
      </header>
      <article className="min-h-0 flex-1 overflow-y-auto px-7 py-5">
        <div className="rounded-lg border-[1.5px] border-[#d9d9e3] bg-white px-8 py-6">
          <EmailBody scenario={scenario} openedAt={row.openedAt} decided={row.verdict !== null} />
        </div>
      </article>
      <VerdictButtons row={row} />
    </div>
  );
}
