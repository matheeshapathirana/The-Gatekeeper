// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import { FakeEventSource } from '@/test/fakeEventSource';
import { useLeaderboardStream } from './useLeaderboardStream';

describe('useLeaderboardStream', () => {
  type Handler = (payload: GameEvents['leaderboardUpdated']) => void;
  let spy: ReturnType<typeof vi.fn<Handler>>;
  let off: () => void;

  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
    spy = vi.fn<Handler>();
    off = gameBus.on('leaderboardUpdated', spy);
  });
  afterEach(() => {
    off();
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('opens /api/events and re-emits leaderboard.updated on the game bus', () => {
    renderHook(() => useLeaderboardStream());
    const source = FakeEventSource.instances[0]!;
    const entries = [{ rank: 1, displayName: 'A', score: 5, you: false }];

    source.emit('leaderboard.updated', JSON.stringify({ entries }));

    expect(source.url).toBe('/api/events');
    expect(spy).toHaveBeenCalledWith({ entries });
  });

  it('ignores a message that is not valid JSON or has no entries array', () => {
    renderHook(() => useLeaderboardStream());
    const source = FakeEventSource.instances[0]!;

    source.emit('leaderboard.updated', 'nope');
    source.emit('leaderboard.updated', '{}');

    expect(spy).not.toHaveBeenCalled();
  });

  it('closes the stream on unmount', () => {
    const { unmount } = renderHook(() => useLeaderboardStream());

    unmount();

    expect(FakeEventSource.instances[0]!.closed).toBe(true);
  });

  describe('when the browser gives up on the stream', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    it('opens a new stream after 5 s, then backs off', () => {
      renderHook(() => useLeaderboardStream());
      FakeEventSource.instances[0]!.fail(true);

      vi.advanceTimersByTime(4_999);
      expect(FakeEventSource.instances).toHaveLength(1);
      vi.advanceTimersByTime(1);
      expect(FakeEventSource.instances).toHaveLength(2);
      expect(FakeEventSource.instances[0]!.closed).toBe(true);
      expect(FakeEventSource.instances[1]!.url).toBe('/api/events');

      FakeEventSource.instances[1]!.fail(true);
      vi.advanceTimersByTime(9_999);
      expect(FakeEventSource.instances).toHaveLength(2);
      vi.advanceTimersByTime(1);
      expect(FakeEventSource.instances).toHaveLength(3);
    });

    it('never waits more than 60 s between tries', () => {
      renderHook(() => useLeaderboardStream());
      for (const wait of [5_000, 10_000, 20_000, 40_000]) {
        FakeEventSource.instances.at(-1)!.fail(true);
        vi.advanceTimersByTime(wait);
      }
      const before = FakeEventSource.instances.length;

      FakeEventSource.instances.at(-1)!.fail(true);
      vi.advanceTimersByTime(60_000);

      expect(FakeEventSource.instances).toHaveLength(before + 1);
    });

    it('starts the wait over once a stream opens', () => {
      renderHook(() => useLeaderboardStream());
      FakeEventSource.instances[0]!.fail(true);
      vi.advanceTimersByTime(5_000);
      FakeEventSource.instances[1]!.open();

      FakeEventSource.instances[1]!.fail(true);
      vi.advanceTimersByTime(5_000);

      expect(FakeEventSource.instances).toHaveLength(3);
    });

    it('leaves a dropped connection to the browser, which reconnects by itself', () => {
      renderHook(() => useLeaderboardStream());

      FakeEventSource.instances[0]!.fail(false);
      vi.advanceTimersByTime(120_000);

      expect(FakeEventSource.instances).toHaveLength(1);
      expect(FakeEventSource.instances[0]!.closed).toBe(false);
    });

    it('cancels a pending retry on unmount', () => {
      const { unmount } = renderHook(() => useLeaderboardStream());
      FakeEventSource.instances[0]!.fail(true);

      unmount();
      vi.advanceTimersByTime(120_000);

      expect(FakeEventSource.instances).toHaveLength(1);
    });
  });
});
