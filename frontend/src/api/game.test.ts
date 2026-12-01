// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './client';
import { fetchAchievements, fetchLeaderboard, fetchNext, fetchProgress, finishAttempt, startAttempt } from './game';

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

describe('game API', () => {
  it('startAttempt posts the day and returns the day rule', async () => {
    const started = { attemptId: 'a1', day: 1, emailCount: 6, arrivalSeconds: 20, clockSeconds: 180 };
    fetchMock.mockResolvedValue(json(started, 201));

    await expect(startAttempt(1)).resolves.toEqual(started);
    expect(lastCall()).toEqual({ path: '/api/game/attempts', method: 'POST', body: JSON.stringify({ day: 1 }) });
  });

  it('fetchAchievements GETs /api/game/achievements', async () => {
    const body = { achievements: [], rank: null, leaderboardScore: 0, displayName: 'Ann Lee' };
    fetchMock.mockResolvedValue(json(body));

    await expect(fetchAchievements()).resolves.toEqual(body);
    expect(lastCall()).toMatchObject({ path: '/api/game/achievements', method: 'GET', body: undefined });
  });

  it('fetchNext gets the next scenario', async () => {
    fetchMock.mockResolvedValue(json({ scenario: { id: 's1' } }));

    await expect(fetchNext('a1')).resolves.toEqual({ scenario: { id: 's1' } });
    expect(lastCall()).toMatchObject({ path: '/api/game/attempts/a1/next', method: 'GET', body: undefined });
  });

  it('fetchNext returns undefined on a 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(fetchNext('a1')).resolves.toBeUndefined();
  });

  it('finishAttempt posts the reason and returns the summary', async () => {
    const summary = {
      status: 'passed',
      failReason: null,
      score: 500,
      breach: 10,
      correct: 5,
      decided: 6,
      total: 6,
      missed: 0,
    };
    fetchMock.mockResolvedValue(json(summary));

    await expect(finishAttempt('a1', 'clock')).resolves.toEqual(summary);
    expect(lastCall()).toEqual({
      path: '/api/game/attempts/a1/finish',
      method: 'POST',
      body: JSON.stringify({ reason: 'clock' }),
    });
  });

  it('fetchProgress gets the unlocked day', async () => {
    fetchMock.mockResolvedValue(json({ unlockedDay: 2 }));

    await expect(fetchProgress()).resolves.toEqual({ unlockedDay: 2 });
    expect(lastCall()).toMatchObject({ path: '/api/game/progress', method: 'GET', body: undefined });
  });

  it('fetchLeaderboard gets the top 10 and your row', async () => {
    const board = {
      entries: [{ rank: 1, displayName: 'Bea', score: 900, you: false }],
      you: { rank: 14, displayName: 'Ann Lee', score: 50, you: true },
    };
    fetchMock.mockResolvedValue(json(board));

    await expect(fetchLeaderboard()).resolves.toEqual(board);
    expect(lastCall()).toMatchObject({ path: '/api/game/leaderboard', method: 'GET', body: undefined });
  });

  it('rejects with an ApiError carrying the server code on a 4xx', async () => {
    fetchMock.mockResolvedValue(json({ error: { code: 'DAY_LOCKED', message: 'Locked.' } }, 403));

    const error = await startAttempt(3).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 403, code: 'DAY_LOCKED' });
  });
});
