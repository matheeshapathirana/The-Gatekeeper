// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPuzzle, openAttachment, submitAnswer } from './ransomware';

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const lastCall = () => {
  const [path, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1] as [string, RequestInit];
  return { path, method: init.method, body: init.body };
};

describe('ransomware API', () => {
  it('openAttachment posts to the attachment and returns the preview of a safe file', async () => {
    fetchMock.mockResolvedValue(json({ malicious: false, preview: 'Payslip for May' }));

    await expect(openAttachment('a1', 's1')).resolves.toEqual({ malicious: false, preview: 'Payslip for May' });
    expect(lastCall()).toEqual({
      path: '/api/game/attempts/a1/attachments/s1/open',
      method: 'POST',
      body: undefined,
    });
  });

  it('openAttachment returns the incident of a malicious file', async () => {
    fetchMock.mockResolvedValue(json({ malicious: true, incidentId: 'i1' }));

    await expect(openAttachment('a1', 's1')).resolves.toEqual({ malicious: true, incidentId: 'i1' });
  });

  it('fetchPuzzle posts to the incident and returns the puzzle', async () => {
    const puzzle = { status: 'open', image: 'data:image/png;base64,AAAA', triesLeft: 3, secondsLeft: 58 };
    fetchMock.mockResolvedValue(json(puzzle));

    await expect(fetchPuzzle('i1')).resolves.toEqual(puzzle);
    expect(lastCall()).toEqual({ path: '/api/game/ransomware/i1/puzzle', method: 'POST', body: undefined });
  });

  it('fetchPuzzle returns a closed status as it is', async () => {
    fetchMock.mockResolvedValue(json({ status: 'contained' }));

    await expect(fetchPuzzle('i1')).resolves.toEqual({ status: 'contained' });
  });

  it('submitAnswer posts the digit and returns the outcome', async () => {
    const outcome = { correct: true, triesLeft: 3, status: 'solved', breach: 10, dayFailed: false };
    fetchMock.mockResolvedValue(json(outcome));

    await expect(submitAnswer('i1', 7)).resolves.toEqual(outcome);
    expect(lastCall()).toEqual({
      path: '/api/game/ransomware/i1/answer',
      method: 'POST',
      body: JSON.stringify({ answer: 7 }),
    });
  });
});
