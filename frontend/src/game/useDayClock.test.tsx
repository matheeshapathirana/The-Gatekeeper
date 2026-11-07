import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '../events/gameBus';
import type { DayRule } from './dayTimer';
import { useDayClock } from './useDayClock';

const rule: DayRule = { emailCount: 2, arrivalSeconds: 5, clockSeconds: 10 };

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
});

describe('useDayClock', () => {
  it('counts down once a second while running', () => {
    const { result } = renderHook(() => useDayClock(rule, true));

    advance(3000);

    expect(result.current.secondsLeft).toBe(7);
    expect(result.current.activeMs).toBe(3000);
  });

  it('does not tick while running is false, and resumes from where it was', () => {
    const { result, rerender } = renderHook(({ running }) => useDayClock(rule, running), {
      initialProps: { running: true },
    });
    advance(2000);

    rerender({ running: false });
    advance(5000);
    expect(result.current.activeMs).toBe(2000);

    rerender({ running: true });
    advance(1000);
    expect(result.current.activeMs).toBe(3000);
  });

  it('pauses while the tab is hidden and resumes without counting the hidden time', () => {
    const { result } = renderHook(() => useDayClock(rule, true));
    advance(2000);

    setHidden(true);
    advance(4000);
    expect(result.current.activeMs).toBe(2000);

    setHidden(false);
    expect(result.current.activeMs).toBe(2000);
    advance(1000);
    expect(result.current.activeMs).toBe(3000);
  });

  it('adds at most 5 s per tick', () => {
    const longRule: DayRule = { emailCount: 2, arrivalSeconds: 5, clockSeconds: 180 };
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const { result } = renderHook(() => useDayClock(longRule, true));

    now += 10 * 60 * 1000;
    advance(1000);

    expect(result.current.activeMs).toBe(5000);
  });

  it('emits dayEnded clock once at zero, and not again on later renders', () => {
    const ended: Array<{ reason: string }> = [];
    const off = gameBus.on('dayEnded', (payload) => ended.push(payload));
    const { result, rerender } = renderHook(() => useDayClock(rule, true));

    advance(9000);
    expect(ended).toHaveLength(0);

    advance(1000);
    expect(result.current.secondsLeft).toBe(0);
    expect(ended).toEqual([{ reason: 'clock' }]);

    advance(3000);
    rerender();
    expect(ended).toHaveLength(1);
    off();
  });

  it('does not emit dayEnded while not running, and emits once it runs', () => {
    const ended: Array<{ reason: string }> = [];
    const off = gameBus.on('dayEnded', (payload) => ended.push(payload));
    const { rerender } = renderHook(({ running }) => useDayClock(rule, running), {
      initialProps: { running: true },
    });
    advance(10000);
    expect(ended).toHaveLength(1);
    rerender({ running: false });
    rerender({ running: true });
    expect(ended).toHaveLength(1);
    off();
  });

  it('reports 0 seconds left and never ends without a rule', () => {
    const ended: Array<{ reason: string }> = [];
    const off = gameBus.on('dayEnded', (payload) => ended.push(payload));
    const { result } = renderHook(() => useDayClock(null, true));

    advance(5000);

    expect(result.current.secondsLeft).toBe(0);
    expect(ended).toHaveLength(0);
    off();
  });

  it('resets when given a new rule object', () => {
    const { result, rerender } = renderHook(({ r }) => useDayClock(r, true), {
      initialProps: { r: rule },
    });
    advance(4000);
    expect(result.current.activeMs).toBe(4000);

    rerender({ r: { ...rule } });

    expect(result.current.activeMs).toBe(0);
    expect(result.current.secondsLeft).toBe(10);
  });

  it('removes its interval and visibilitychange listener on unmount', () => {
    const addSpy = vi.spyOn(document, 'addEventListener');
    const removeSpy = vi.spyOn(document, 'removeEventListener');
    const { unmount } = renderHook(() => useDayClock(rule, true));
    const added = addSpy.mock.calls.filter(([type]) => type === 'visibilitychange');
    expect(added).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    const removed = removeSpy.mock.calls.filter(([type]) => type === 'visibilitychange');
    expect(removed).toHaveLength(1);
    expect(removed[0][1]).toBe(added[0][1]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
