import { EmailBody } from './EmailBody';
import type { InboxRow } from './inboxState';
import { SenderLine } from './SenderLine';
import { VerdictButtons } from './VerdictButtons';

/** The selected email: sender, subject, the letter itself and the verdict buttons. */
export function ReadingPane({ row }: { row: InboxRow | null }) {
  if (!row) {
    return (
      <div className="flex min-w-0 flex-1 items-center justify-center px-10 py-7">
        <p className="text-[17px] font-bold text-muted">Pick an email to read.</p>
      </div>
    );
  }

  const { scenario } = row;
  return (
    <div className="flex min-w-0 flex-1 flex-col justify-between gap-6 overflow-y-auto px-10 py-7">
      <article className="flex flex-col gap-[18px]">
        <SenderLine scenarioId={scenario.id} name={scenario.sender.name} address={scenario.sender.address} />
        <h2 className="font-display text-[34px] leading-tight text-ink">{scenario.subject}</h2>
        <div className="rounded-[14px] border-2 border-letter-edge bg-white px-8 py-7">
          <EmailBody scenario={scenario} openedAt={row.openedAt} decided={row.verdict !== null} />
        </div>
      </article>
      <VerdictButtons row={row} />
    </div>
  );
}
