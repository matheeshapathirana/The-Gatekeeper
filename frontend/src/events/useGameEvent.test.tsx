// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from './gameBus';
import { useGameEvent } from './useGameEvent';

afterEach(cleanup);

describe('useGameEvent', () => {
  it('calls the handler when the event is emitted', () => {
    const handler = vi.fn();
    renderHook(() => useGameEvent('breachChanged', handler));

    act(() => gameBus.emit('breachChanged', { breach: 55 }));

    expect(handler).toHaveBeenCalledExactlyOnceWith({ breach: 55 });
  });

  it('stops listening when the component unmounts', () => {
    const handler = vi.fn();
    const { unmount } = renderHook(() => useGameEvent('breachChanged', handler));

    unmount();
    gameBus.emit('breachChanged', { breach: 55 });

    expect(handler).not.toHaveBeenCalled();
  });

  it('uses the latest handler without resubscribing', () => {
    const first = vi.fn();
    const second = vi.fn();
    const onSpy = vi.spyOn(gameBus, 'on');
    const { rerender } = renderHook(({ handler }) => useGameEvent('dayEnded', handler), {
      initialProps: { handler: first },
    });

    rerender({ handler: second });
    act(() => gameBus.emit('dayEnded', { reason: 'clock' }));

    expect(onSpy).toHaveBeenCalledOnce();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
    onSpy.mockRestore();
  });

  it('moves the subscription when the event type changes', () => {
    const handler = vi.fn();
    const { rerender } = renderHook(
      ({ type }: { type: 'dayEnded' | 'breachChanged' }) => useGameEvent(type, handler),
      { initialProps: { type: 'dayEnded' } },
    );

    rerender({ type: 'breachChanged' });
    gameBus.emit('dayEnded', { reason: 'clock' });
    gameBus.emit('breachChanged', { breach: 5 });

    expect(handler).toHaveBeenCalledExactlyOnceWith({ breach: 5 });
  });
});
