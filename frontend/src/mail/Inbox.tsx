import unreadDot from '@/assets/desk/unread-dot.svg';
import type { Ref } from 'react';
import { WindowBar } from '@/desktop/AppWindow';
import { cn } from '@/lib/utils';
import { Avatar } from './Avatar';
import type { InboxRow } from './inboxState';
import { NextArrival, type NextArrivalProps } from './NextArrival';

export interface InboxProps {
  rows: InboxRow[];
  selectedId: string | null;
  unread: number;
  onSelect: (scenarioId: string) => void;
  /** The wait for the next email; left out when the day's schedule is not known. */
  arrival?: NextArrivalProps;
  ref?: Ref<HTMLElement>;
}

const decisions = {
  safe: { word: 'SAFE', pill: 'bg-mint' },
  report: { word: 'REPORTED', pill: 'bg-alarm' },
  signed_in: { word: 'SAFE', pill: 'bg-mint' },
} as const;

/** Emails in arrival order. Unread rows carry a dot; decided rows are greyed and carry a SAFE or REPORTED pill. */
export function Inbox({ rows, selectedId, unread, onSelect, arrival, ref }: InboxProps) {
  return (
    <aside
      ref={ref}
      aria-label="Inbox"
      className="flex w-[430px] shrink-0 flex-col overflow-hidden rounded-2xl border-4 border-ink bg-paper shadow-card"
    >
      <WindowBar
        title="INBOX"
        aside={
          unread > 0 && (
            <span className="rounded-full border-2 border-ink bg-alarm px-2.5 py-1 font-display text-[13px] leading-none text-paper">
              {unread} NEW
            </span>
          )
        }
      />

      <ul className="flex min-h-0 flex-1 flex-col overflow-y-auto">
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
                  'flex w-full items-center gap-3 border-b-2 px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-royal',
                  selected ? 'border-b-royal border-l-8 border-l-royal bg-sticky' : 'border-b-[#e4e0d0] bg-paper',
                  decision ? 'text-muted' : 'text-ink',
                )}
              >
                <Avatar name={row.scenario.sender.name} />

                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className={cn('truncate text-[16px]', decision ? 'font-extrabold' : 'font-display')}>
                      {row.scenario.sender.name}
                      {isUnread && <span className="sr-only"> Unread</span>}
                    </span>
                    <span className="shrink-0 font-mono text-[12px] text-muted">{row.arrivedAt}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className={cn('truncate text-[14px]', decision ? 'font-normal' : 'font-bold')}>
                      {row.scenario.subject}
                    </span>
                    {decision && (
                      <span
                        className={cn(
                          'shrink-0 rounded-full border-2 border-ink px-2.5 py-1 font-display text-[11px] leading-none text-ink',
                          decision.pill,
                        )}
                      >
                        {decision.word}
                      </span>
                    )}
                  </span>
                </span>

                {isUnread && <img src={unreadDot} alt="" width={12} height={12} className="shrink-0" />}
              </button>
            </li>
          );
        })}
      </ul>

      {arrival && <NextArrival {...arrival} />}
    </aside>
  );
}
