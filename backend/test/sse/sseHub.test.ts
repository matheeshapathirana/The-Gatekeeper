import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSseHub, PING_INTERVAL_MS, type SseRequest, type SseResponse } from '../../src/sse/sseHub.js';

// A request whose 'close' listener the test can fire, like a browser tab closing.
function fakeReq() {
  let onClose: (() => void) | undefined;
  const req: SseRequest & { close(): void } = {
    on(_event, listener) {
      onClose = listener;
      return req;
    },
    close() {
      onClose?.();
    },
  };
  return req;
}

// A response that records what the hub writes; `failWrites` makes it act like a dead socket.
function fakeRes() {
  const res = {
    headers: {} as Record<string, string>,
    chunks: [] as string[],
    flushed: 0,
    failWrites: false,
    setHeader(name: string, value: string) {
      res.headers[name] = value;
    },
    flushHeaders() {
      res.flushed++;
    },
    write(chunk: string) {
      if (res.failWrites) throw new Error('socket closed');
      res.chunks.push(chunk);
      return true;
    },
  };
  return res satisfies SseResponse;
}

describe('SSE hub', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('sets the stream headers and flushes them on add', () => {
    const hub = createSseHub();
    const res = fakeRes();

    hub.add(1, fakeReq(), res);

    expect(res.headers).toMatchObject({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    expect(res.flushed).toBe(1);
    expect(hub.size()).toBe(1);
  });

  it('writes messages in the SSE wire format', () => {
    const hub = createSseHub();
    const res = fakeRes();
    const client = hub.add(1, fakeReq(), res);

    hub.send(client, 'leaderboard.updated', { entries: [] });

    expect(res.chunks).toEqual(['event: leaderboard.updated\ndata: {"entries":[]}\n\n']);
  });

  it('publishes to every client, calling a data function once per viewer', () => {
    const hub = createSseHub();
    const res1 = fakeRes();
    const res2 = fakeRes();
    hub.add(1, fakeReq(), res1);
    hub.add(2, fakeReq(), res2);
    const data = vi.fn((id: number) => ({ id }));

    hub.publish('x', data);

    expect(res1.chunks).toEqual(['event: x\ndata: {"id":1}\n\n']);
    expect(res2.chunks).toEqual(['event: x\ndata: {"id":2}\n\n']);
    expect(data).toHaveBeenCalledTimes(2);
  });

  it('publishes a plain value to every client', () => {
    const hub = createSseHub();
    const res1 = fakeRes();
    const res2 = fakeRes();
    hub.add(1, fakeReq(), res1);
    hub.add(2, fakeReq(), res2);

    hub.publish('x', { n: 1 });

    expect(res1.chunks).toEqual(['event: x\ndata: {"n":1}\n\n']);
    expect(res2.chunks).toEqual(res1.chunks);
  });

  it('pings every 25 s', () => {
    const hub = createSseHub();
    const res = fakeRes();
    hub.add(1, fakeReq(), res);

    vi.advanceTimersByTime(PING_INTERVAL_MS - 1);
    expect(res.chunks).toEqual([]);

    vi.advanceTimersByTime(1);
    expect(PING_INTERVAL_MS).toBe(25_000);
    expect(res.chunks).toEqual([': ping\n\n']);
  });

  it('removes a client and stops its pings when the request closes', () => {
    const hub = createSseHub();
    const req = fakeReq();
    const res = fakeRes();
    hub.add(1, req, res);

    req.close();
    vi.advanceTimersByTime(2 * PING_INTERVAL_MS);

    expect(hub.size()).toBe(0);
    expect(res.chunks).toEqual([]);
  });

  it('ignores send to a client that has already closed', () => {
    const hub = createSseHub();
    const req = fakeReq();
    const res = fakeRes();
    const client = hub.add(1, req, res);
    req.close();

    hub.send(client, 'leaderboard.updated', { entries: [] });

    expect(res.chunks).toEqual([]);
  });

  it('drops a client whose write throws and still reaches the others', () => {
    const hub = createSseHub();
    const res1 = fakeRes();
    const res2 = fakeRes();
    hub.add(1, fakeReq(), res1);
    hub.add(2, fakeReq(), res2);
    res1.failWrites = true;

    hub.publish('x', { n: 1 });

    expect(hub.size()).toBe(1);
    expect(res2.chunks).toEqual(['event: x\ndata: {"n":1}\n\n']);
  });
});
