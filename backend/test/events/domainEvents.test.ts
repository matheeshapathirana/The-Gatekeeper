// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDomainEvents } from '../../src/events/domainEvents.js';

describe('domain events', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  it('hands the payload to every listener of that event', async () => {
    const events = createDomainEvents();
    const seen: string[] = [];
    events.on('user.registered', ({ userId }) => void seen.push(`first:${userId}`));
    events.on('user.registered', ({ userId }) => void seen.push(`second:${userId}`));

    await events.emit('user.registered', { userId: 7 });

    expect(seen).toEqual(['first:7', 'second:7']);
  });

  it('leaves the listeners of other events alone', async () => {
    const events = createDomainEvents();
    const loggedIn = vi.fn();
    events.on('user.loggedIn', loggedIn);

    await events.emit('user.registered', { userId: 7 });

    expect(loggedIn).not.toHaveBeenCalled();
  });

  it('resolves only when a slow listener has finished', async () => {
    const events = createDomainEvents();
    let finished = false;
    events.on('user.registered', async () => {
      await sleep(30);
      finished = true;
    });

    await events.emit('user.registered', { userId: 7 });

    expect(finished).toBe(true);
  });

  it('a listener that throws is logged and does not stop the others or the emitter', async () => {
    const events = createDomainEvents();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const second = vi.fn();
    events.on('user.registered', () => {
      throw new Error('listener broke');
    });
    events.on('user.registered', async () => {
      throw new Error('async listener broke');
    });
    events.on('user.registered', second);

    await expect(events.emit('user.registered', { userId: 7 })).resolves.toBeUndefined();

    expect(second).toHaveBeenCalledWith({ userId: 7 });
    expect(logged).toHaveBeenCalledTimes(2);
    expect(logged.mock.calls[0]).toEqual(['domain.listener_failed', 'user.registered', 'listener broke']);
  });

  it('emitting with nobody listening is fine', async () => {
    const events = createDomainEvents();

    await expect(events.emit('user.registered', { userId: 7 })).resolves.toBeUndefined();
  });
});
