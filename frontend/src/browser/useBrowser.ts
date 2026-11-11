import { useCallback, useReducer } from 'react';
import { useGameEvent } from '@/events/useGameEvent';
import { browserReducer, closedBrowser, type BrowserState } from './browserState';

/** The Browser app's state, driven by the game bus. `close` is for Esc and the tab's ×. */
export function useBrowser(): { state: BrowserState; close(): void } {
  const [state, dispatch] = useReducer(browserReducer, closedBrowser);

  useGameEvent('linkOpened', (payload) => dispatch({ type: 'opened', ...payload }));
  useGameEvent('verdictGiven', ({ scenarioId }) => dispatch({ type: 'verdictGiven', scenarioId }));
  useGameEvent('verdictFailed', (payload) => dispatch({ type: 'verdictFailed', ...payload }));
  useGameEvent('verdictResolved', ({ scenarioId }) => dispatch({ type: 'verdictResolved', scenarioId }));
  // A new day or the end of this one always takes the player back to the desk.
  useGameEvent('dayStarted', () => dispatch({ type: 'closed' }));
  useGameEvent('dayEnded', () => dispatch({ type: 'closed' }));

  const close = useCallback(() => dispatch({ type: 'closed' }), []);
  return { state, close };
}
