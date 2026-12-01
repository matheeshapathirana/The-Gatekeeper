// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { LoginPage } from '@/events/types';
import { makeResult } from '@/mail/testFixtures';
import { useBrowser } from './useBrowser';

afterEach(cleanup);

const page: LoginPage = {
  url: 'https://cloudbox.com/login',
  secure: true,
  brand: 'CloudBox',
  title: 'Sign in to CloudBox',
  fields: ['email', 'password'],
};

function openPage() {
  const hook = renderHook(() => useBrowser());
  act(() => gameBus.emit('linkOpened', { scenarioId: 's1', page, openedAt: 1000, decided: false }));
  return hook;
}

describe('useBrowser', () => {
  it('opens on linkOpened', () => {
    const { result } = openPage();
    expect(result.current.state).toEqual({ status: 'ready', scenarioId: 's1', page, openedAt: 1000, error: null });
  });

  it('closes when the verdict for that email is resolved', () => {
    const { result } = openPage();
    act(() => gameBus.emit('verdictGiven', { scenarioId: 's1', verdict: 'signed_in', seconds: 3 }));
    expect(result.current.state.status).toBe('sending');
    act(() => gameBus.emit('verdictResolved', { scenarioId: 's1', result: makeResult() }));
    expect(result.current.state.status).toBe('closed');
  });

  it('a retryable failure re-enables the page', () => {
    const { result } = openPage();
    act(() => gameBus.emit('verdictGiven', { scenarioId: 's1', verdict: 'report', seconds: 3 }));
    act(() => gameBus.emit('verdictFailed', { scenarioId: 's1', message: 'Network error', retryable: true }));
    expect(result.current.state.status).toBe('ready');
  });

  it.each([
    ['dayStarted', { attemptId: 'a2', day: 2, clockSeconds: 210 }],
    ['dayEnded', { reason: 'clock' }],
  ] as const)('%s closes the browser', (type, payload) => {
    const { result } = openPage();
    act(() => gameBus.emit(type, payload as never));
    expect(result.current.state.status).toBe('closed');
  });

  it('close() closes it', () => {
    const { result } = openPage();
    act(() => result.current.close());
    expect(result.current.state.status).toBe('closed');
  });
});
