import type { LoginPage } from '@/events/types';

// The Browser app's state (spec §4). It only ever shows one page, for one email.

export type OpenBrowserState = {
  /** `ready`: the buttons work. `sending`: a verdict is on its way. `decided`: the page is for review only. */
  status: 'ready' | 'sending' | 'decided';
  scenarioId: string;
  page: LoginPage;
  openedAt: number;
  error: string | null;
};

export type BrowserState = { status: 'closed' } | OpenBrowserState;

export type BrowserAction =
  | { type: 'opened'; scenarioId: string; page: LoginPage; openedAt: number; decided: boolean }
  | { type: 'verdictGiven'; scenarioId: string }
  | { type: 'verdictFailed'; scenarioId: string; message: string; retryable: boolean }
  | { type: 'verdictResolved'; scenarioId: string }
  | { type: 'closed' };

export const closedBrowser: BrowserState = { status: 'closed' };

const RETRY_MESSAGE = "Couldn't send your answer. Try again.";

export function browserReducer(state: BrowserState, action: BrowserAction): BrowserState {
  if (action.type === 'opened') {
    const { scenarioId, page, openedAt, decided } = action;
    return { status: decided ? 'decided' : 'ready', scenarioId, page, openedAt, error: null };
  }
  if (action.type === 'closed') return state.status === 'closed' ? state : closedBrowser;

  // Verdict events only matter for the email whose page is open; a late reply after closing changes nothing.
  if (state.status === 'closed' || action.scenarioId !== state.scenarioId) return state;

  switch (action.type) {
    case 'verdictGiven':
      return state.status === 'ready' ? { ...state, status: 'sending', error: null } : state;
    case 'verdictFailed':
      return action.retryable
        ? { ...state, status: 'ready', error: RETRY_MESSAGE }
        : { ...state, status: 'decided', error: action.message };
    case 'verdictResolved':
      return closedBrowser;
  }
}
