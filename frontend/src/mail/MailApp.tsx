import { useState } from 'react';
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

  return (
    <AppWindow title="Inbox" bare className="flex-1 rounded-[20px] border-3">
      <Inbox rows={state.rows} selectedId={state.selectedId} unread={unreadCount(state)} onSelect={select} />
      <ReadingPane row={selected} />
      {feedback?.verdict && feedback.result && (
        <FeedbackCard verdict={feedback.verdict} result={feedback.result} onNext={() => setFeedbackFor(null)} />
      )}
    </AppWindow>
  );
}
