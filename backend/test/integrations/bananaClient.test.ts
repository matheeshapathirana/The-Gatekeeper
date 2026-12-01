// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it, vi } from 'vitest';
import { createBananaClient } from '../../src/integrations/bananaClient.js';

const IMAGE = 'iVBORw0KGgoAAAANSUhEUgAAApQAAAFo';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const reply = (status: number, text = '') => new Response(text, { status });

function clientWith(fetchImpl: typeof fetch, timeoutMs = 5000) {
  return createBananaClient({ baseUrl: 'https://banana.test/api.php', timeoutMs, fetch: fetchImpl });
}

describe('createBananaClient', () => {
  it('asks for JSON with the image inside the response', async () => {
    const fetchMock = vi.fn(async () => json({ question: IMAGE, solution: 4 }));
    await clientWith(fetchMock as unknown as typeof fetch).getPuzzle();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://banana.test/api.php?out=json&base64=yes');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('returns the image and the solution', async () => {
    const fetchMock = async () => json({ question: IMAGE, solution: 4 });
    expect(await clientWith(fetchMock).getPuzzle()).toEqual({ imageBase64: IMAGE, solution: 4 });
  });

  it('accepts the digits 0 and 9', async () => {
    expect((await clientWith(async () => json({ question: IMAGE, solution: 0 })).getPuzzle())?.solution).toBe(0);
    expect((await clientWith(async () => json({ question: IMAGE, solution: 9 })).getPuzzle())?.solution).toBe(9);
  });

  it('returns null on a network error', async () => {
    const fetchMock = async () => {
      throw new TypeError('fetch failed');
    };
    expect(await clientWith(fetchMock).getPuzzle()).toBeNull();
  });

  it('does not retry a network error that is not a timeout', async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    await clientWith(fetchMock as unknown as typeof fetch).getPuzzle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns null on HTTP 429 without retrying', async () => {
    const fetchMock = vi.fn(async () => reply(429));
    expect(await clientWith(fetchMock as unknown as typeof fetch).getPuzzle()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not retry a 404', async () => {
    const fetchMock = vi.fn(async () => reply(404));
    expect(await clientWith(fetchMock as unknown as typeof fetch).getPuzzle()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries once after a 500 and uses the second answer', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(500))
      .mockResolvedValueOnce(json({ question: IMAGE, solution: 7 }));
    expect(await clientWith(fetchMock as unknown as typeof fetch).getPuzzle()).toEqual({
      imageBase64: IMAGE,
      solution: 7,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('gives up with null after a second 500', async () => {
    const fetchMock = vi.fn(async () => reply(500));
    expect(await clientWith(fetchMock as unknown as typeof fetch).getPuzzle()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns null, after one retry, when the request times out', async () => {
    const hangs = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    const result = await clientWith(hangs as unknown as typeof fetch, 20).getPuzzle();
    expect(result).toBeNull();
    expect(hangs).toHaveBeenCalledTimes(2);
  });

  it('returns null when the body is not JSON', async () => {
    const fetchMock = async () => reply(200, '<html>maintenance</html>');
    expect(await clientWith(fetchMock).getPuzzle()).toBeNull();
  });

  it.each([
    ['a missing question', { solution: 4 }],
    ['an empty question', { question: '', solution: 4 }],
    ['a question that is not a string', { question: 12, solution: 4 }],
    ['a question that is not base64', { question: 'not base64!!', solution: 4 }],
    ['a missing solution', { question: IMAGE }],
    ['a solution that is a string', { question: IMAGE, solution: '4' }],
    ['a solution below 0', { question: IMAGE, solution: -1 }],
    ['a solution above 9', { question: IMAGE, solution: 10 }],
    ['a solution that is not a whole number', { question: IMAGE, solution: 4.5 }],
    ['a body that is not an object', [IMAGE, 4]],
  ])('returns null for %s', async (_label, body) => {
    expect(await clientWith(async () => json(body)).getPuzzle()).toBeNull();
  });
});
