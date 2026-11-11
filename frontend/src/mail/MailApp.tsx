import { useRef, useState } from 'react';
import { AppWindow } from '@/desktop/AppWindow';
import { gameBus } from '@/events/gameBus';
import { useGameEvent } from '@/events/useGameEvent';
import { useVerdictSender } from '@/game/useVerdictSender';
import { useAttachmentOpener } from '@/ransomware/useAttachmentOpener';
import { FeedbackCard } from './FeedbackCard';
import { Inbox } from './Inbox';
import { unreadCount } from './inboxState';
import { ReadingPane } from './ReadingPane';
import { useDeskShortcuts } from './useDeskShortcuts';
import { useInbox } from './useInbox';

/**
 * The Inbox window: the email list, the reading pane and, after each decision, the feedback card.
 * `shortcutsEnabled` turns the desk keys off, for when the inbox is not what the player is using.
 */
export function MailApp({ shortcutsEnabled = true }: { shortcutsEnabled?: boolean } = {}) {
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
    <AppWindow title="Inbox" bare className="flex-1 rounded-[20px] border-3">
      {/* The card is modal: nothing behind it can take focus or clicks while it is open. */}
      <div inert={cardOpen} className="flex min-h-0 min-w-0 flex-1">
        <Inbox ref={inboxRef} rows={state.rows} selectedId={state.selectedId} unread={unreadCount(state)} onSelect={select} />
        <ReadingPane row={selected} />
      </div>
      {feedback?.verdict && feedback.result && (
        <FeedbackCard verdict={feedback.verdict} result={feedback.result} onNext={closeCard} />
      )}
    </AppWindow>
  );
}
