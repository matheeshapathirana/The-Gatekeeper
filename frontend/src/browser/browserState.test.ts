// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import type { LoginPage } from '@/events/types';
import { browserReducer, closedBrowser, type BrowserState, type OpenBrowserState } from './browserState';

const page: LoginPage = {
  url: 'http://payfiow.com/secure',
  secure: false,
  brand: 'PayFlow',
  title: 'Verify your PayFlow account',
  fields: ['email', 'password'],
};

const open = (partial: Partial<OpenBrowserState> = {}): OpenBrowserState => ({
  status: 'ready',
  scenarioId: 's1',
  page,
  openedAt: 1000,
  error: null,
  ...partial,
});

describe('browserReducer', () => {
  it('opens ready from closed', () => {
    const next = browserReducer(closedBrowser, { type: 'opened', scenarioId: 's1', page, openedAt: 1000, decided: false });
    expect(next).toEqual(open());
  });

  it('opens a decided email as decided', () => {
    const next = browserReducer(closedBrowser, { type: 'opened', scenarioId: 's1', page, openedAt: 1000, decided: true });
    expect(next).toEqual(open({ status: 'decided' }));
  });

  it('a new page replaces the open one', () => {
    const other = { ...page, title: 'Sign in to CloudBox' };
    const next = browserReducer(open({ status: 'sending' }), {
      type: 'opened',
      scenarioId: 's2',
      page: other,
      openedAt: 2000,
      decided: false,
    });
    expect(next).toEqual(open({ scenarioId: 's2', page: other, openedAt: 2000 }));
  });

  it('a verdict for the open email moves ready to sending', () => {
    expect(browserReducer(open(), { type: 'verdictGiven', scenarioId: 's1' })).toEqual(open({ status: 'sending' }));
  });

  it('a verdict leaves a decided page decided', () => {
    const state = open({ status: 'decided' });
    expect(browserReducer(state, { type: 'verdictGiven', scenarioId: 's1' })).toBe(state);
  });

  it('a retryable failure goes back to ready with a message', () => {
    const next = browserReducer(open({ status: 'sending' }), {
      type: 'verdictFailed',
      scenarioId: 's1',
      message: 'Network error',
      retryable: true,
    });
    expect(next).toEqual(open({ error: "Couldn't send your answer. Try again." }));
  });

  it('a final failure keeps the buttons off and shows the server message', () => {
    const next = browserReducer(open({ status: 'sending' }), {
      type: 'verdictFailed',
      scenarioId: 's1',
      message: 'You already decided this email.',
      retryable: false,
    });
    expect(next).toEqual(open({ status: 'decided', error: 'You already decided this email.' }));
  });

  it('the result for the open email closes the browser', () => {
    expect(browserReducer(open({ status: 'sending' }), { type: 'verdictResolved', scenarioId: 's1' })).toEqual(closedBrowser);
  });

  it.each(['ready', 'sending', 'decided'] as const)('closed from %s', (status) => {
    expect(browserReducer(open({ status }), { type: 'closed' })).toEqual(closedBrowser);
  });

  it('ignores verdict events for another email', () => {
    const state = open({ status: 'sending' });
    expect(browserReducer(state, { type: 'verdictGiven', scenarioId: 's2' })).toBe(state);
    expect(browserReducer(state, { type: 'verdictFailed', scenarioId: 's2', message: 'x', retryable: true })).toBe(state);
    expect(browserReducer(state, { type: 'verdictResolved', scenarioId: 's2' })).toBe(state);
  });

  it('stays closed when a late reply arrives after the day ended', () => {
    const state: BrowserState = closedBrowser;
    expect(browserReducer(state, { type: 'verdictResolved', scenarioId: 's1' })).toBe(state);
    expect(browserReducer(state, { type: 'verdictFailed', scenarioId: 's1', message: 'x', retryable: true })).toBe(state);
    expect(browserReducer(state, { type: 'verdictGiven', scenarioId: 's1' })).toBe(state);
  });
});
