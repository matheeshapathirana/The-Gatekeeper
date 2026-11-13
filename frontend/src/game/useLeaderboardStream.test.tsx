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
});
