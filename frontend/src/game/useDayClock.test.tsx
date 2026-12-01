// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '../events/gameBus';
import type { GameEvents } from '../events/types';
import { arrivalsDue, type DayRule } from './dayTimer';
import { useDayClock } from './useDayClock';

const rule: DayRule = { emailCount: 2, arrivalSeconds: 5, clockSeconds: 10 };

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

function emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]) {
  act(() => {
    gameBus.emit(type, payload);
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

  describe('ransomware', () => {
    const longRule: DayRule = { emailCount: 5, arrivalSeconds: 20, clockSeconds: 180 };
    const trigger = (incidentId = 'i1') => emit('ransomwareTriggered', { incidentId });
    const resolve = (solved: boolean, contained?: boolean, incidentId = 'i1') =>
      emit('ransomwareResolved', { incidentId, solved, contained });

    it('the clock stops between ransomwareTriggered and ransomwareResolved', () => {
      const { result } = renderHook(() => useDayClock(longRule, true));
      advance(3000);

      trigger();
      advance(10000);
      expect(result.current.activeMs).toBe(3000);
      expect(result.current.secondsLeft).toBe(177);

      resolve(false);
      advance(2000);
      expect(result.current.activeMs).toBe(5000);
    });

    it('a duplicate trigger is harmless, and one resolve resumes the clock', () => {
      const { result } = renderHook(() => useDayClock(longRule, true));
      trigger();
      trigger();
      advance(3000);
      expect(result.current.activeMs).toBe(0);

      resolve(false);
      advance(1000);
      expect(result.current.activeMs).toBe(1000);
    });

    it('a solved resolution takes 30 seconds off secondsLeft but leaves activeMs alone', () => {
      const { result } = renderHook(() => useDayClock(longRule, true));
      advance(4000);
      const due = arrivalsDue(longRule, result.current.activeMs);
      trigger();

      resolve(true);

      expect(result.current.secondsLeft).toBe(146);
      expect(result.current.activeMs).toBe(4000);
      expect(arrivalsDue(longRule, result.current.activeMs)).toBe(due);

      advance(1000);
      expect(result.current.secondsLeft).toBe(145);
      expect(result.current.activeMs).toBe(5000);
    });

    it.each([
      ['unsolved', false, undefined],
      ['contained', false, true],
    ])('an %s resolution takes nothing off', (_name, solved, contained) => {
      const { result } = renderHook(() => useDayClock(longRule, true));
      advance(4000);
      trigger();

      resolve(solved, contained);

      expect(result.current.secondsLeft).toBe(176);
      expect(result.current.activeMs).toBe(4000);
    });

    it('a resolution for an incident never triggered changes nothing', () => {
      const { result } = renderHook(() => useDayClock(longRule, true));
      advance(2000);

      emit('ransomwareResolved', { incidentId: 'ghost', solved: false });
      advance(1000);

      expect(result.current.activeMs).toBe(3000);
    });

    it('an unknown id resolved as solved takes nothing off and does not unpause a real lock', () => {
      const { result } = renderHook(() => useDayClock(longRule, true));
      advance(2000);
      trigger();

      resolve(true, undefined, 'ghost');
      advance(5000);

      expect(result.current.secondsLeft).toBe(178);
      expect(result.current.activeMs).toBe(2000);
    });

    it('the same incident resolved twice as solved takes 30 seconds off once', () => {
      const { result } = renderHook(() => useDayClock(longRule, true));
      trigger();

      resolve(true);
      resolve(true);

      expect(result.current.secondsLeft).toBe(150);
    });

    it('two overlapping incidents keep the clock stopped until both are resolved', () => {
      const { result } = renderHook(() => useDayClock(longRule, true));
      advance(1000);
      trigger('i1');
      trigger('i2');

      resolve(false, undefined, 'i1');
      advance(5000);
      expect(result.current.activeMs).toBe(1000);

      resolve(false, undefined, 'i2');
      advance(2000);
      expect(result.current.activeMs).toBe(3000);
    });

    it('a new dayStarted clears a stale lock', () => {
      const { result } = renderHook(() => useDayClock(longRule, true));
      trigger();
      advance(3000);
      expect(result.current.activeMs).toBe(0);

      emit('dayStarted', { attemptId: 'a2', day: 2, clockSeconds: 180 });
      advance(2000);

      expect(result.current.activeMs).toBe(2000);
    });

    it('a penalty that empties the clock ends the day once with reason clock', () => {
      const ended: Array<{ reason: string }> = [];
      const off = gameBus.on('dayEnded', (payload) => ended.push(payload));
      const { result } = renderHook(() => useDayClock(rule, true));
      advance(2000);
      trigger();
      expect(ended).toHaveLength(0);

      resolve(true);

      expect(result.current.secondsLeft).toBe(0);
      expect(ended).toEqual([{ reason: 'clock' }]);
      advance(3000);
      expect(ended).toHaveLength(1);
      off();
    });

    it('a penalty that empties the clock while a second incident is open ends the day only once both are resolved', () => {
      const ended: Array<{ reason: string }> = [];
      const off = gameBus.on('dayEnded', (payload) => ended.push(payload));
      const { result } = renderHook(() => useDayClock(rule, true));
      advance(2000);
      trigger('i1');
      trigger('i2');

      resolve(true, undefined, 'i1');
      expect(result.current.secondsLeft).toBe(0);
      advance(3000);
      expect(ended).toHaveLength(0);

      resolve(false, undefined, 'i2');
      expect(ended).toEqual([{ reason: 'clock' }]);
      advance(3000);
      expect(ended).toHaveLength(1);
      off();
    });

    it('a new rule forgets the penalty', () => {
      const { result, rerender } = renderHook(({ r }) => useDayClock(r, true), {
        initialProps: { r: longRule },
      });
      trigger();
      resolve(true);
      expect(result.current.secondsLeft).toBe(150);

      rerender({ r: { ...longRule } });

      expect(result.current.secondsLeft).toBe(180);
    });
  });
});
