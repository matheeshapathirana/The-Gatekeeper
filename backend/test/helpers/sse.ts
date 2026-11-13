import type { AddressInfo } from 'node:net';
import type { TestContext } from './app.js';

export interface TestStream {
  status: number;
  // The next full `event:` message; `: ping` comments are skipped.
  next(): Promise<{ event: string; data: unknown }>;
  close(): void;
}

// Opens GET /api/events on a real server (supertest cannot read a stream that never ends).
export async function openStream(ctx: TestContext, cookie?: string): Promise<TestStream> {
  const server = ctx.app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  const controller = new AbortController();

  const close = () => {
    controller.abort();
    server.closeAllConnections();
    server.close();
  };

  const res = await fetch(`http://127.0.0.1:${port}/api/events`, {
    headers: cookie ? { Cookie: cookie } : {},
    signal: controller.signal,
  });

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  async function next() {
    for (;;) {
      const end = buffer.indexOf('\n\n');
      if (end !== -1) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (block.startsWith(':')) continue;
        const event = /^event: (.*)$/m.exec(block)?.[1] ?? 'message';
        const data = /^data: (.*)$/m.exec(block)?.[1] ?? 'null';
        return { event, data: JSON.parse(data) as unknown };
      }
      const { value, done } = await reader.read();
      if (done) throw new Error('the stream ended');
      buffer += decoder.decode(value, { stream: true });
    }
  }

  return { status: res.status, next, close };
}
