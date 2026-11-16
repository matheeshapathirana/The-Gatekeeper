// Keeps every open Server-Sent Events stream and pushes messages down them.
// One hub per server instance: on Vercel each instance has its own, so a stream only hears
// what its own instance publishes; the snapshot sent on connect lets a reconnect catch up.

export const PING_INTERVAL_MS = 25_000;

// The parts of Express's req and res the hub needs, so tests can pass small fakes.
export interface SseRequest {
  on(event: 'close', listener: () => void): unknown;
}

export interface SseResponse {
  setHeader(name: string, value: string): unknown;
  flushHeaders(): void;
  write(chunk: string): unknown;
}

export interface SseClient {
  readonly userId: number;
}

export interface SseHub {
  add(userId: number, req: SseRequest, res: SseResponse): SseClient;
  send(client: SseClient, event: string, data: unknown): void;
  // `data` may be a function of the viewer's user id, so each viewer can get their own row marked.
  publish(event: string, data: unknown): void;
  size(): number;
}

interface OpenClient extends SseClient {
  res: SseResponse;
  timer: ReturnType<typeof setInterval>;
}

const message = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

export function createSseHub(): SseHub {
  const clients = new Set<OpenClient>();

  function remove(client: OpenClient) {
    clearInterval(client.timer);
    clients.delete(client);
  }

  // A closed stream is skipped; a write that throws (a dead socket) drops that client only.
  function write(client: SseClient, chunk: string) {
    const open = client as OpenClient;
    if (!clients.has(open)) return;
    try {
      open.res.write(chunk);
    } catch {
      remove(open);
    }
  }

  return {
    add(userId, req, res) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();

      // A comment line now and then stops proxies from closing an idle stream.
      const timer = setInterval(() => write(client, ': ping\n\n'), PING_INTERVAL_MS);
      timer.unref?.();
      const client: OpenClient = { userId, res, timer };
      clients.add(client);

      // The connection's own lifecycle is an event too: when the browser goes, so does the client.
      req.on('close', () => remove(client));
      return client;
    },

    send(client, event, data) {
      write(client, message(event, data));
    },

    publish(event, data) {
      for (const client of [...clients]) {
        const payload = typeof data === 'function' ? (data as (userId: number) => unknown)(client.userId) : data;
        write(client, message(event, payload));
      }
    },

    size: () => clients.size,
  };
}
