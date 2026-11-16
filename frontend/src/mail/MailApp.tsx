import { useRef, useState } from 'react';
import { gameBus } from '@/events/gameBus';
import { useGameEvent } from '@/events/useGameEvent';
import { useVerdictSender } from '@/game/useVerdictSender';
import { useAttachmentOpener } from '@/ransomware/useAttachmentOpener';
import { FeedbackCard } from './FeedbackCard';
import { Inbox } from './Inbox';
import { unreadCount } from './inboxState';
import { ReadingPane } from './ReadingPane';
import type { NextArrivalProps } from './NextArrival';
import { useDeskShortcuts } from './useDeskShortcuts';
import { useInbox } from './useInbox';

/**
 * The Inbox window: the email list, the reading pane and, after each decision, the feedback card.
 * `shortcutsEnabled` turns the desk keys off, for when the inbox is not what the player is using.
 */
export interface MailAppProps {
  shortcutsEnabled?: boolean;
  /** The day's arrival schedule, for the "next email" strip under the list. */
  schedule?: { emailCount: number; arrivalSeconds: number; activeMs: number } | null;
}

/** Where the next email stands: seconds to go, how far through the wait, and how many are decided. */
function arrivalFor(
  schedule: NonNullable<MailAppProps['schedule']>,
  arrived: number,
  decided: number,
): NextArrivalProps {
  const { emailCount, arrivalSeconds, activeMs } = schedule;
  const total = emailCount;
  if (arrived >= emailCount) return { secondsToNext: null, progress: 1, decided, total };
  // The first email comes at once; the next one is due `arrived` intervals into the day.
  const remaining = Math.max(0, arrived * arrivalSeconds - activeMs / 1000);
  const progress = Math.min(1, Math.max(0, 1 - remaining / arrivalSeconds));
  return { secondsToNext: remaining, progress, decided, total };
}

export function MailApp({ shortcutsEnabled = true, schedule = null }: MailAppProps = {}) {
  const { state, select } = useInbox();
  useVerdictSender();
  useAttachmentOpener();

  const [feedbackFor, setFeedbackFor] = useState<string | null>(null);
  useGameEvent('verdictResolved', ({ scenarioId }) => setFeedbackFor(scenarioId));
  useGameEvent('dayStarted', () => setFeedbackFor(null));

  const selected = state.rows.find((row) => row.scenario.id === state.selectedId) ?? null;
  // A result for an email that is not in the inbox (a late reply from a finished day) shows nothing.
  const feedback = state.rows.find((row) => row.scenario.id === feedbackFor);
  const cardOpen = Boolean(feedback?.verdict && feedback.result);

  const decidedCount = state.rows.filter((row) => row.verdict && row.result).length;
  const inboxRef = useRef<HTMLElement>(null);
  function closeCard() {
    if (!feedback) return;
    setFeedbackFor(null);
    // The day flow waits for this before it shows the end screen.
    gameBus.emit('feedbackClosed', { scenarioId: feedback.scenario.id });
    // The button that opened the card is disabled by now, so the card cannot hand focus back to it.
    inboxRef.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
  }

  useDeskShortcuts({
    enabled: shortcutsEnabled,
    rows: state.rows,
    selectedId: state.selectedId,
    cardOpen,
    onSelect: select,
    onCloseCard: closeCard,
  });

  return (
    <section aria-label="Inbox" className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      {/* The card is modal: nothing behind it can take focus or clicks while it is open. */}
      <div inert={cardOpen} className="flex min-h-0 min-w-0 flex-1 gap-6">
        <Inbox
          ref={inboxRef}
          rows={state.rows}
          selectedId={state.selectedId}
          unread={unreadCount(state)}
          onSelect={select}
          arrival={schedule ? arrivalFor(schedule, state.rows.length, decidedCount) : undefined}
        />
        <ReadingPane row={selected} />
      </div>
      {feedback?.verdict && feedback.result && (
        <FeedbackCard verdict={feedback.verdict} result={feedback.result} onNext={closeCard} />
      )}
    </section>
  );
}
