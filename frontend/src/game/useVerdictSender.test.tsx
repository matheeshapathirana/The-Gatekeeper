// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import { makeResult } from '@/mail/testFixtures';
import { useVerdictSender } from './useVerdictSender';

type Logged = { [K in keyof GameEvents]: [K, GameEvents[K]] }[keyof GameEvents];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const apiError = (status: number, code: string, message: string) =>
  json({ error: { code, message } }, status);

let log: Logged[];
let unsubscribe: (() => void)[];
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  log = [];
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  unsubscribe = (['verdictResolved', 'breachChanged', 'ransomwareTriggered', 'dayEnded', 'verdictFailed'] as const).map((type) =>
    gameBus.on(type, ((payload: never) => log.push([type, payload] as Logged)) as never),
  );
});

afterEach(() => {
  cleanup();
  unsubscribe.forEach((off) => off());
  vi.unstubAllGlobals();
});

const startDay = (attemptId = 'a1') => gameBus.emit('dayStarted', { attemptId, day: 1, clockSeconds: 180 });
const decide = (seconds = 7.5) => gameBus.emit('verdictGiven', { scenarioId: 's1', verdict: 'report', seconds });
const settled = () => vi.waitFor(() => expect(log.length).toBeGreaterThan(0));

describe('useVerdictSender', () => {
  it('posts the verdict to the current attempt', async () => {
    fetchMock.mockResolvedValue(json(makeResult()));
    renderHook(() => useVerdictSender());
    startDay();
    decide();
    await settled();

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/game/attempts/a1/verdicts');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"scenarioId":"s1","verdict":"report","seconds":7.5}');
  });

  it('emits verdictResolved then breachChanged with the server reply', async () => {
    const result = makeResult({ score: 100, breach: 25 });
    fetchMock.mockResolvedValue(json(result));
    renderHook(() => useVerdictSender());
    startDay();
    decide();
    await vi.waitFor(() => expect(log).toHaveLength(2));

    expect(log).toEqual([
      ['verdictResolved', { scenarioId: 's1', result }],
      ['breachChanged', { breach: 25 }],
    ]);
  });

  it('emits dayEnded breach when the day failed', async () => {
    fetchMock.mockResolvedValue(json(makeResult({ breach: 100, dayFailed: true })));
    renderHook(() => useVerdictSender());
    startDay();
    decide();
    await vi.waitFor(() => expect(log).toHaveLength(3));

    expect(log[2]).toEqual(['dayEnded', { reason: 'breach' }]);
  });

  it('announces the ransomware incident after the verdict and the breach', async () => {
    const result = makeResult({ breach: 5, ransomwareIncidentId: 'i1' });
    fetchMock.mockResolvedValue(json(result));
    renderHook(() => useVerdictSender());
    startDay();
    decide();
    await vi.waitFor(() => expect(log).toHaveLength(3));

    expect(log).toEqual([
      ['verdictResolved', { scenarioId: 's1', result }],
      ['breachChanged', { breach: 5 }],
      ['ransomwareTriggered', { incidentId: 'i1' }],
    ]);
  });

  it('announces no incident when the result has none', async () => {
    fetchMock.mockResolvedValue(json(makeResult()));
    renderHook(() => useVerdictSender());
    startDay();
    decide();
    await vi.waitFor(() => expect(log).toHaveLength(2));

    expect(log.map(([type]) => type)).not.toContain('ransomwareTriggered');
  });

  it('ALREADY_DECIDED is not retryable', async () => {
    fetchMock.mockResolvedValue(apiError(409, 'ALREADY_DECIDED', 'You have already decided on that email.'));
    renderHook(() => useVerdictSender());
    startDay();
    decide();
    await settled();

    expect(log).toEqual([
      ['verdictFailed', { scenarioId: 's1', message: 'You have already decided on that email.', retryable: false }],
    ]);
  });

  it('ATTEMPT_OVER ends the day', async () => {
    fetchMock.mockResolvedValue(apiError(409, 'ATTEMPT_OVER', 'This day has already ended.'));
    renderHook(() => useVerdictSender());
    startDay();
    decide();
    await vi.waitFor(() => expect(log).toHaveLength(2));

    expect(log).toContainEqual([
      'verdictFailed',
      { scenarioId: 's1', message: 'This day has already ended.', retryable: false },
    ]);
    expect(log).toContainEqual(['dayEnded', { reason: 'clock' }]);
  });

  it('a network failure is retryable', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    renderHook(() => useVerdictSender());
    startDay();
    decide();
    await settled();

    expect(log).toEqual([
      [
        'verdictFailed',
        {
          scenarioId: 's1',
          message: "We can't reach the server. Check your connection and try again.",
          retryable: true,
        },
      ],
    ]);
  });

  it('fails when the day has not started', async () => {
    renderHook(() => useVerdictSender());
    decide();
    await settled();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(log).toEqual([
      ['verdictFailed', { scenarioId: 's1', message: 'The day has not started.', retryable: true }],
    ]);
  });

  it('drops a reply that arrives after a new dayStarted', async () => {
    let reply!: (response: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((resolve) => (reply = resolve)));
    renderHook(() => useVerdictSender());
    startDay('a1');
    decide();
    startDay('a2');
    reply(json(makeResult({ score: 999, breach: 80, dayFailed: true })));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(log).toEqual([]);
  });

  it('drops a failure that arrives after a new dayStarted', async () => {
    let fail!: (error: Error) => void;
    fetchMock.mockReturnValue(new Promise<Response>((_, reject) => (fail = reject)));
    renderHook(() => useVerdictSender());
    startDay('a1');
    decide();
    startDay('a2');
    fail(new TypeError('Failed to fetch'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(log).toEqual([]);
  });

  it('a new dayStarted replaces the attempt id', async () => {
    fetchMock.mockResolvedValue(json(makeResult()));
    renderHook(() => useVerdictSender());
    startDay('a1');
    startDay('a2');
    decide();
    await settled();

    expect(fetchMock.mock.calls[0]![0]).toBe('/api/game/attempts/a2/verdicts');
  });
});
