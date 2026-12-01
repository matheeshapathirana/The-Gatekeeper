// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import { makeResult, makeScenario } from './testFixtures';
import { useInbox } from './useInbox';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 9, 29, 9, 14));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const emit = <K extends keyof GameEvents>(type: K, payload: GameEvents[K]) => act(() => gameBus.emit(type, payload));

describe('useInbox', () => {
  it('emailArrived adds a row stamped with the local time', () => {
    const { result } = renderHook(() => useInbox());
    emit('emailArrived', { scenario: makeScenario({ id: 'a' }) });
    expect(result.current.state.rows).toHaveLength(1);
    expect(result.current.state.rows[0]).toMatchObject({ arrivedAt: '09:14', openedAt: null });
  });

  it('select opens the email: selects it and emits emailOpened once even when called twice', () => {
    const opened: GameEvents['emailOpened'][] = [];
    const off = gameBus.on('emailOpened', (payload) => opened.push(payload));
    const { result } = renderHook(() => useInbox());
    emit('emailArrived', { scenario: makeScenario({ id: 'a' }) });

    act(() => result.current.select('a'));
    act(() => result.current.select('a'));
    off();

    expect(opened).toEqual([{ scenarioId: 'a', openedAt: Date.now() }]);
    expect(result.current.state.selectedId).toBe('a');
    expect(result.current.state.rows[0]!.openedAt).toBe(Date.now());
  });

  it('verdictGiven, verdictResolved and verdictFailed update the row', () => {
    const { result } = renderHook(() => useInbox());
    emit('emailArrived', { scenario: makeScenario({ id: 'a' }) });

    emit('verdictGiven', { scenarioId: 'a', verdict: 'report', seconds: 3 });
    expect(result.current.state.rows[0]!.verdict).toBe('report');

    emit('verdictFailed', { scenarioId: 'a', message: 'Offline', retryable: true });
    expect(result.current.state.rows[0]).toMatchObject({ verdict: null, error: 'Offline' });

    emit('verdictGiven', { scenarioId: 'a', verdict: 'safe', seconds: 4 });
    const reply = makeResult({ score: 100 });
    emit('verdictResolved', { scenarioId: 'a', result: reply });
    expect(result.current.state.rows[0]).toMatchObject({ verdict: 'safe', result: reply });
  });

  it('dayStarted clears the rows and selection', () => {
    const { result } = renderHook(() => useInbox());
    emit('emailArrived', { scenario: makeScenario({ id: 'a' }) });
    act(() => result.current.select('a'));

    emit('dayStarted', { attemptId: 'a2', day: 2, clockSeconds: 210 });

    expect(result.current.state).toEqual({ rows: [], selectedId: null });
  });
});
