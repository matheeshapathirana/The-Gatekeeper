import readSpacer from '@/assets/mail/read-spacer.svg';
import unreadDot from '@/assets/mail/unread-dot.svg';
import type { Ref } from 'react';
import { cn } from '@/lib/utils';
import type { InboxRow } from './inboxState';

export interface InboxProps {
  rows: InboxRow[];
  selectedId: string | null;
  unread: number;
  onSelect: (scenarioId: string) => void;
  ref?: Ref<HTMLElement>;
}

const decisions = {
  safe: { icon: '✓', word: 'Safe' },
  report: { icon: '⚑', word: 'Reported' },
  signed_in: { icon: '✓', word: 'Safe' },
} as const;

/** Emails in arrival order. Unread rows carry a dot; decided rows show an icon and a word. */
export function Inbox({ rows, selectedId, unread, onSelect, ref }: InboxProps) {
  return (
    <aside ref={ref} aria-label="Inbox" className="flex w-[420px] shrink-0 flex-col gap-2 overflow-y-auto border-r-3 border-ink px-5 pb-5 pt-6">
      <div className="flex items-center gap-2.5 px-1 pb-2">
        <h2 className="font-display text-[28px] leading-none text-ink">INBOX</h2>
        <span className="rounded-full bg-ink px-2.5 py-0.5 text-[14px] font-extrabold text-white">{unread}</span>
      </div>

      <ul className="flex flex-col gap-2">
        {rows.map((row) => {
          const selected = row.scenario.id === selectedId;
          const isUnread = row.openedAt === null;
          const decision = row.verdict && row.result ? decisions[row.verdict] : null;

          return (
            <li key={row.scenario.id}>
              <button
                type="button"
                aria-current={selected ? 'true' : undefined}
                onClick={() => onSelect(row.scenario.id)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-[14px] border-3 px-3.5 py-3.5 text-left text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal',
                  selected ? 'border-ink bg-sun shadow-[4px_4px_0_0_var(--ink)]' : 'border-transparent',
                )}
              >
                <img src={isUnread ? unreadDot : readSpacer} alt="" width={10} height={16} className="shrink-0" />

                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={cn('truncate text-[16px]', isUnread ? 'font-extrabold' : 'font-bold')}>
                    {row.scenario.sender.name}
                    {isUnread && <span className="sr-only"> Unread</span>}
                  </span>
                  <span className={cn('truncate text-[14px]', !selected && 'text-muted')}>{row.scenario.subject}</span>
                </span>

                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className={cn('text-[13px] font-bold', !selected && 'text-muted')}>{row.arrivedAt}</span>
                  {decision && (
                    <span className="flex items-center gap-1 text-[12px] font-extrabold">
                      <span aria-hidden="true">{decision.icon}</span>
                      {decision.word}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
