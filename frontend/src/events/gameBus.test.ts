// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it, vi } from 'vitest';
import { createBus } from './gameBus';

describe('gameBus', () => {
  it('delivers the payload to a subscriber', () => {
    const bus = createBus();
    const handler = vi.fn();
    bus.on('linkHovered', handler);

    bus.emit('linkHovered', { url: 'https://example.com' });

    expect(handler).toHaveBeenCalledExactlyOnceWith({ url: 'https://example.com' });
  });

  it('delivers to every subscriber of an event, in subscription order', () => {
    const bus = createBus();
    const calls: string[] = [];
    bus.on('breachChanged', () => calls.push('first'));
    bus.on('breachChanged', () => calls.push('second'));

    bus.emit('breachChanged', { breach: 40 });

    expect(calls).toEqual(['first', 'second']);
  });

  it('only calls handlers of the emitted event', () => {
    const bus = createBus();
    const other = vi.fn();
    bus.on('dayEnded', other);

    bus.emit('breachChanged', { breach: 10 });

    expect(other).not.toHaveBeenCalled();
  });

  it('stops delivering after unsubscribe, without affecting other subscribers', () => {
    const bus = createBus();
    const removed = vi.fn();
    const kept = vi.fn();
    const unsubscribe = bus.on('emailOpened', removed);
    bus.on('emailOpened', kept);

    unsubscribe();
    bus.emit('emailOpened', { scenarioId: 'd1-a', openedAt: 1 });

    expect(removed).not.toHaveBeenCalled();
    expect(kept).toHaveBeenCalledOnce();
  });

  it('allows unsubscribing twice', () => {
    const bus = createBus();
    const unsubscribe = bus.on('dayEnded', vi.fn());

    unsubscribe();

    expect(() => unsubscribe()).not.toThrow();
  });

  it('is safe to emit with no listeners', () => {
    const bus = createBus();

    expect(() => bus.emit('dayEnded', { reason: 'clock' })).not.toThrow();
  });

  it('lets a handler unsubscribe itself while the event is being delivered', () => {
    const bus = createBus();
    const later = vi.fn();
    const unsubscribe = bus.on('breachChanged', () => unsubscribe());
    bus.on('breachChanged', later);

    bus.emit('breachChanged', { breach: 1 });
    bus.emit('breachChanged', { breach: 2 });

    expect(later).toHaveBeenCalledTimes(2);
  });

  it('keeps separate buses independent', () => {
    const a = createBus();
    const b = createBus();
    const onB = vi.fn();
    b.on('dayEnded', onB);

    a.emit('dayEnded', { reason: 'breach' });

    expect(onB).not.toHaveBeenCalled();
  });
});
