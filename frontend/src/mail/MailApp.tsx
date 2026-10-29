import { useRef, useState } from 'react';
import { AppWindow } from '@/desktop/AppWindow';
import { useGameEvent } from '@/events/useGameEvent';
import { useVerdictSender } from '@/game/useVerdictSender';
import { FeedbackCard } from './FeedbackCard';
import { Inbox } from './Inbox';
import { unreadCount } from './inboxState';
import { ReadingPane } from './ReadingPane';
import { useInbox } from './useInbox';

/** The Inbox window: the email list, the reading pane and, after each decision, the feedback card. */
export function MailApp() {
  const { state, select } = useInbox();
  useVerdictSender();

  const [feedbackFor, setFeedbackFor] = useState<string | null>(null);
  useGameEvent('verdictResolved', ({ scenarioId }) => setFeedbackFor(scenarioId));
  useGameEvent('dayStarted', () => setFeedbackFor(null));

  const selected = state.rows.find((row) => row.scenario.id === state.selectedId) ?? null;
  // A result for an email that is not in the inbox (a late reply from a finished day) shows nothing.
  const feedback = state.rows.find((row) => row.scenario.id === feedbackFor);
  const cardOpen = Boolean(feedback?.verdict && feedback.result);

  const inboxRef = useRef<HTMLElement>(null);
  function closeCard() {
    setFeedbackFor(null);
    // The button that opened the card is disabled by now, so the card cannot hand focus back to it.
    inboxRef.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
  }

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
