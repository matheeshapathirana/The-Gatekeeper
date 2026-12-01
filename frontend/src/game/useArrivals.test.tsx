// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchNext } from '@/api/game';
import { ApiError } from '@/api/client';
import type { PublicScenario } from '@/events/types';
import { gameBus } from '../events/gameBus';
import { makeScenario } from '../mail/testFixtures';
import type { DayRule } from './dayTimer';
import { useArrivals } from './useArrivals';

vi.mock('@/api/game');

type Next = { scenario: PublicScenario } | undefined;

const rule: DayRule = { emailCount: 3, arrivalSeconds: 20, clockSeconds: 180 };

type Props = { attemptId: string | null; activeMs: number; running: boolean };
const initial: Props = { attemptId: 'a1', activeMs: 0, running: true };

const fetchNextMock = vi.mocked(fetchNext);
let arrived: PublicScenario[] = [];
let off: () => void;

function setup(props: Partial<Props> = {}) {
  return renderHook((p: Props) => useArrivals({ ...p, rule }), { initialProps: { ...initial, ...props } });
}

async function flush() {
  await act(async () => {});
}

function deferred() {
  let resolve!: (value: Next) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<Next>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  arrived = [];
  off = gameBus.on('emailArrived', ({ scenario }) => arrived.push(scenario));
  fetchNextMock.mockReset();
  fetchNextMock.mockImplementation(async () => ({ scenario: makeScenario() }));
});

afterEach(() => {
  off();
  cleanup();
});

describe('useArrivals', () => {
  it('requests the first email as soon as the day is running', async () => {
    setup();
    await flush();

    expect(fetchNextMock).toHaveBeenCalledExactlyOnceWith('a1');
    expect(arrived).toEqual([makeScenario()]);
  });

  it('asks for the second only when it is due', async () => {
    const { rerender } = setup();
    await flush();

    rerender({ ...initial, activeMs: 19_999 });
    await flush();
    expect(fetchNextMock).toHaveBeenCalledTimes(1);

    rerender({ ...initial, activeMs: 20_000 });
    await flush();
    expect(fetchNextMock).toHaveBeenCalledTimes(2);
    expect(arrived).toHaveLength(2);
  });

  it('never asks for more than the day has emails', async () => {
    const { rerender } = setup();
    await flush();
    for (const activeMs of [20_000, 40_000, 60_000, 120_000]) {
      rerender({ ...initial, activeMs });
      await flush();
    }

    expect(fetchNextMock).toHaveBeenCalledTimes(3);
  });

  it('stops asking after a 204', async () => {
    fetchNextMock.mockResolvedValue(undefined);
    const { rerender } = setup();
    await flush();
    expect(fetchNextMock).toHaveBeenCalledTimes(1);

    rerender({ ...initial, activeMs: 20_000 });
    await flush();
    rerender({ ...initial, activeMs: 40_000 });
    await flush();

    expect(fetchNextMock).toHaveBeenCalledTimes(1);
    expect(arrived).toHaveLength(0);
  });

  it('keeps one request in flight', async () => {
    const first = deferred();
    fetchNextMock.mockReturnValueOnce(first.promise);
    const { rerender } = setup();

    rerender({ ...initial, activeMs: 20_000 });
    rerender({ ...initial, activeMs: 40_000 });
    await flush();
    expect(fetchNextMock).toHaveBeenCalledTimes(1);

    first.resolve({ scenario: makeScenario({ id: 'first' }) });
    await flush();
    rerender({ ...initial, activeMs: 41_000 });
    await flush();

    expect(fetchNextMock).toHaveBeenCalledTimes(2);
    expect(arrived.map((s) => s.id)).toEqual(['first', 's1']);
  });

  it('retries on the next tick after a network error or 5xx', async () => {
    fetchNextMock
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK', 'offline'))
      .mockRejectedValueOnce(new ApiError(503, 'UNAVAILABLE', 'down'));
    const { rerender } = setup();
    await flush();
    expect(fetchNextMock).toHaveBeenCalledTimes(1);
    expect(arrived).toHaveLength(0);

    rerender({ ...initial, activeMs: 1000 });
    await flush();
    expect(fetchNextMock).toHaveBeenCalledTimes(2);
    expect(arrived).toHaveLength(0);

    rerender({ ...initial, activeMs: 2000 });
    await flush();
    expect(fetchNextMock).toHaveBeenCalledTimes(3);
    expect(arrived).toHaveLength(1);

    rerender({ ...initial, activeMs: 3000 });
    await flush();
    expect(fetchNextMock).toHaveBeenCalledTimes(3);
  });

  it.each([401, 409])('stops for good on a %i', async (status) => {
    fetchNextMock.mockRejectedValue(new ApiError(status, 'NOPE', 'no'));
    const { rerender } = setup();
    await flush();

    for (const activeMs of [1000, 2000, 20_000, 40_000]) {
      rerender({ ...initial, activeMs });
      await flush();
    }

    expect(fetchNextMock).toHaveBeenCalledTimes(1);
    expect(arrived).toHaveLength(0);
  });

  it('does nothing while running is false, and asks once it runs', async () => {
    const { rerender } = setup({ running: false });
    rerender({ ...initial, running: false, activeMs: 40_000 });
    await flush();
    expect(fetchNextMock).not.toHaveBeenCalled();

    rerender({ ...initial, running: true, activeMs: 40_000 });
    await flush();
    expect(fetchNextMock).toHaveBeenCalledTimes(1);
  });

  it('does nothing without an attempt or a rule', async () => {
    type WithRule = Props & { rule: DayRule | null };
    const first: WithRule = { ...initial, attemptId: null, rule };
    const { rerender } = renderHook((p: WithRule) => useArrivals(p), { initialProps: first });
    rerender({ ...initial, attemptId: 'a1', rule: null });
    await flush();

    expect(fetchNextMock).not.toHaveBeenCalled();
  });

  it('ignores a reply that lands after the attempt changed', async () => {
    const stale = deferred();
    fetchNextMock.mockReturnValueOnce(stale.promise);
    const { rerender } = setup();
    expect(fetchNextMock).toHaveBeenCalledWith('a1');

    rerender({ ...initial, attemptId: 'a2' });
    await flush();
    expect(fetchNextMock).toHaveBeenLastCalledWith('a2');
    expect(arrived).toHaveLength(1);

    stale.resolve({ scenario: makeScenario({ id: 'stale' }) });
    await flush();

    expect(arrived.map((s) => s.id)).toEqual(['s1']);
  });

  it('starts over for a new attempt, even after the old one was stopped', async () => {
    fetchNextMock.mockRejectedValueOnce(new ApiError(401, 'NOPE', 'no'));
    const { rerender } = setup();
    await flush();
    rerender({ ...initial, activeMs: 1000 });
    await flush();
    expect(fetchNextMock).toHaveBeenCalledTimes(1);

    rerender({ ...initial, attemptId: 'a2', activeMs: 0 });
    await flush();

    expect(fetchNextMock).toHaveBeenCalledTimes(2);
    expect(fetchNextMock).toHaveBeenLastCalledWith('a2');
    expect(arrived).toHaveLength(1);
  });

  it('emits nothing for a reply that lands after unmount', async () => {
    const late = deferred();
    fetchNextMock.mockReturnValueOnce(late.promise);
    const { unmount } = setup();

    unmount();
    late.resolve({ scenario: makeScenario() });
    await flush();

    expect(arrived).toHaveLength(0);
  });
});
