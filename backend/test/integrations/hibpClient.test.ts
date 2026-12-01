// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it, vi } from 'vitest';
import { createHibpClient } from '../../src/integrations/hibpClient.js';

const SUFFIX = '1E4C9B93F3F0682250B6CF8331B7EE68FD8';
const OTHER = '0000000000000000000000000000000000A';

const rangeBody = (...lines: string[]) => lines.join('\r\n');
const reply = (status: number, text = '') => new Response(text, { status });

function clientWith(fetchImpl: typeof fetch, timeoutMs = 5000) {
  return createHibpClient({ baseUrl: 'https://hibp.test', timeoutMs, fetch: fetchImpl });
}

describe('createHibpClient', () => {
  it('asks for the range of the first five SHA-1 characters, with padding and a User-Agent', async () => {
    const fetchMock = vi.fn(async () => reply(200, rangeBody(`${SUFFIX}:3`)));
    await clientWith(fetchMock as unknown as typeof fetch).timesSeen('password');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://hibp.test/range/5BAA6');
    expect(init.headers).toMatchObject({
      'Add-Padding': 'true',
      'User-Agent': 'The-Gatekeeper-SFE-Assignment',
    });
  });

  it('returns the count listed for the matching suffix', async () => {
    const fetchMock = async () => reply(200, rangeBody(`${OTHER}:9`, `${SUFFIX}:3861493`));
    expect(await clientWith(fetchMock).timesSeen('password')).toBe(3861493);
  });

  it('returns 0 when the suffix is not listed', async () => {
    const fetchMock = async () => reply(200, rangeBody(`${OTHER}:9`));
    expect(await clientWith(fetchMock).timesSeen('password')).toBe(0);
  });

  it('returns 0 when the suffix is listed only as padding with count 0', async () => {
    const fetchMock = async () => reply(200, rangeBody(`${SUFFIX}:0`));
    expect(await clientWith(fetchMock).timesSeen('password')).toBe(0);
  });

  it('returns null on a network error', async () => {
    const fetchMock = async () => {
      throw new TypeError('fetch failed');
    };
    expect(await clientWith(fetchMock).timesSeen('password')).toBeNull();
  });

  it('returns null on HTTP 429 without retrying', async () => {
    const fetchMock = vi.fn(async () => reply(429));
    expect(await clientWith(fetchMock as unknown as typeof fetch).timesSeen('password')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not retry a 404', async () => {
    const fetchMock = vi.fn(async () => reply(404));
    expect(await clientWith(fetchMock as unknown as typeof fetch).timesSeen('password')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries once after a 500 and uses the second answer', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(500))
      .mockResolvedValueOnce(reply(200, rangeBody(`${SUFFIX}:7`)));
    expect(await clientWith(fetchMock as unknown as typeof fetch).timesSeen('password')).toBe(7);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('gives up with null after a second 500', async () => {
    const fetchMock = vi.fn(async () => reply(500));
    expect(await clientWith(fetchMock as unknown as typeof fetch).timesSeen('password')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns null, after one retry, when the request times out', async () => {
    const hangs = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    const result = await clientWith(hangs as unknown as typeof fetch, 20).timesSeen('password');
    expect(result).toBeNull();
    expect(hangs).toHaveBeenCalledTimes(2);
  });

  it('returns null when the body is not in range format', async () => {
    const fetchMock = async () => reply(200, '<html>maintenance</html>');
    expect(await clientWith(fetchMock).timesSeen('password')).toBeNull();
  });
});
