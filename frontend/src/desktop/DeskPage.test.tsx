import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DaySummary } from '@/api/game';
import { AuthProvider } from '@/auth/AuthContext';
import type { PublicScenario, VerdictResult } from '@/events/types';
import { makeResult, makeScenario } from '@/mail/testFixtures';
import { DeskPage } from './DeskPage';

const rule = { emailCount: 1, arrivalSeconds: 20, clockSeconds: 180 };

const summary: DaySummary = {
  status: 'passed',
  failReason: null,
  score: 100,
  breach: 0,
  correct: 1,
  decided: 1,
  total: 1,
  missed: 0,
};

const result: VerdictResult = makeResult({ correct: true, scoreDelta: 100, score: 100, explanation: 'Well spotted.' });

type Call = { method: string; path: string; body: unknown };
let calls: Call[];
let emails: Record<string, PublicScenario[]>;
let attemptCount: number;
// The email each new attempt serves; the browser tests swap in one with a login page.
let scenarioFor: (attemptId: string) => PublicScenario;

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

/** A small fake of the game API: each start makes a new attempt with its own queue of emails. */
function fakeServer(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const path = String(input);
  const method = init.method ?? 'GET';
  const body = init.body ? JSON.parse(String(init.body)) : undefined;
  calls.push({ method, path, body });

  if (path === '/api/auth/me') return Promise.resolve(json({ user: { id: 1, email: 'ann@example.com', displayName: 'Ann Lee' } }));
  if (path === '/api/game/progress') return Promise.resolve(json({ unlockedDay: 2 }));
  if (method === 'POST' && path === '/api/game/attempts') {
    attemptCount += 1;
    const attemptId = `a${attemptCount}`;
    emails[attemptId] = [scenarioFor(attemptId)];
    return Promise.resolve(json({ ...rule, attemptId, day: (body as { day: number }).day }));
  }
  const next = path.match(/^\/api\/game\/attempts\/(\w+)\/next$/);
  if (next) {
    const scenario = emails[next[1]]?.shift();
    return Promise.resolve(scenario ? json({ scenario }) : new Response(null, { status: 204 }));
  }
  if (path.endsWith('/verdicts')) return Promise.resolve(json(result));
  if (path.endsWith('/finish')) return Promise.resolve(json(summary));
  return Promise.reject(new Error(`unexpected ${method} ${path}`));
}

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  emails = {};
  attemptCount = 0;
  scenarioFor = (attemptId) => makeScenario({ id: `s-${attemptId}`, subject: `Subject ${attemptId}` });
  vi.stubGlobal('fetch', vi.fn(fakeServer));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// Lets the fake server's replies, and the state updates they cause, settle.
async function settle() {
  for (let i = 0; i < 5; i += 1) await act(async () => {});
}

async function advance(ms: number) {
  for (let left = ms; left > 0; left -= 1000) {
    await act(async () => {
      vi.advanceTimersByTime(Math.min(1000, left));
    });
  }
  await settle();
}

const finishCalls = () => calls.filter((call) => call.path.endsWith('/finish'));
const tile = (day: number) => screen.getByRole('button', { name: new RegExp(`^Day ${day}\\b`) });
const emailRow = (attemptId: string) => screen.queryByRole('button', { name: new RegExp(`Subject ${attemptId}`) });
const deskWrapper = () => screen.getByRole('main').closest('.contents');

async function startDay(day = 1) {
  render(
    <AuthProvider>
      <DeskPage />
    </AuthProvider>,
  );
  await settle();
  fireEvent.click(tile(day));
  await settle();
}

describe('DeskPage', () => {
  it('plays a day from the start screen to the end screen', async () => {
    await startDay();

    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(emailRow('a1')!);
    fireEvent.click(screen.getByRole('button', { name: 'SAFE' }));
    await settle();

    // The last verdict ended the day, but the end screen waits for the feedback card.
    expect(finishCalls()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'NEXT EMAIL' }));
    await settle();

    expect(finishCalls()).toEqual([{ method: 'POST', path: '/api/game/attempts/a1/finish', body: { reason: 'all_decided' } }]);
    expect(screen.getByText('DAY PASSED')).toBeTruthy();
    expect(screen.getByText('1 of 1')).toBeTruthy();
  });

  it('works from the keyboard: J, S and Esc', async () => {
    await startDay();

    fireEvent.keyDown(window, { key: 'j' });
    fireEvent.keyDown(window, { key: 's' });
    await settle();
    expect(screen.getByRole('button', { name: 'NEXT EMAIL' })).toBeTruthy();

    // The day is ending now; Esc must still close the last card so the end screen can follow.
    fireEvent.keyDown(window, { key: 'Escape' });
    await settle();

    expect(finishCalls()).toHaveLength(1);
    expect(screen.getByText('DAY PASSED')).toBeTruthy();
  });

  it('ends on the clock with no verdict', async () => {
    await startDay();

    await advance(rule.clockSeconds * 1000);

    expect(finishCalls()).toEqual([{ method: 'POST', path: '/api/game/attempts/a1/finish', body: { reason: 'clock' } }]);
    expect(screen.getByText('DAY PASSED')).toBeTruthy();
  });

  it('Next day starts the next attempt with an empty inbox, keeping MailApp mounted', async () => {
    await startDay();
    await advance(rule.clockSeconds * 1000);
    const inbox = screen.getByRole('complementary', { name: 'Inbox' });

    fireEvent.click(screen.getByRole('button', { name: 'START DAY 2' }));
    await settle();

    expect(calls.filter((call) => call.method === 'POST' && call.path === '/api/game/attempts').map((call) => call.body)).toEqual([
      { day: 1 },
      { day: 2 },
    ]);
    expect(emailRow('a1')).toBeNull();
    expect(emailRow('a2')).not.toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    // Same element: the inbox was not remounted between days.
    expect(screen.getByRole('complementary', { name: 'Inbox' })).toBe(inbox);
  });

  it('Retry day replays the same day, and Back to office returns to the start screen', async () => {
    await startDay();
    await advance(rule.clockSeconds * 1000);

    fireEvent.click(screen.getByRole('button', { name: 'RETRY DAY 1' }));
    await settle();
    expect(calls.filter((call) => call.path === '/api/game/attempts').at(-1)?.body).toEqual({ day: 1 });
    expect(emailRow('a2')).not.toBeNull();

    await advance(rule.clockSeconds * 1000);
    fireEvent.click(screen.getByRole('button', { name: 'BACK TO OFFICE' }));
    await settle();
    expect(screen.getByRole('dialog', { name: 'YOUR WEEK' })).toBeTruthy();
  });

  it('locks the desk while an overlay shows', async () => {
    render(
    <AuthProvider>
      <DeskPage />
    </AuthProvider>,
  );
    await settle();
    expect(deskWrapper()?.hasAttribute('inert')).toBe(true);

    fireEvent.click(tile(1));
    await settle();
    expect(deskWrapper()?.hasAttribute('inert')).toBe(false);

    await advance(rule.clockSeconds * 1000);
    expect(deskWrapper()?.hasAttribute('inert')).toBe(true);
  });

  it('keeps the shortcuts off under the start screen', async () => {
    render(
    <AuthProvider>
      <DeskPage />
    </AuthProvider>,
  );
    await settle();
    fireEvent.keyDown(window, { key: 'j' });
    expect(calls.some((call) => call.path.endsWith('/verdicts'))).toBe(false);
    expect(screen.getByRole('dialog', { name: 'YOUR WEEK' })).toBeTruthy();
  });

  describe('the Browser app', () => {
    const page = {
      url: 'http://payfiow.com/secure',
      secure: false,
      brand: 'PayFlow',
      title: 'Verify your PayFlow account',
      fields: ['email', 'password'],
    };

    beforeEach(() => {
      scenarioFor = (attemptId) =>
        makeScenario({
          id: `s-${attemptId}`,
          kind: 'login_page',
          subject: `Subject ${attemptId}`,
          body: '{{link:go}}',
          links: [{ id: 'go', text: 'Sign in to PayFlow', href: page.url, page }],
        });
    });

    const verdictCalls = () => calls.filter((call) => call.path.endsWith('/verdicts'));

    async function openBrowser() {
      await startDay();
      fireEvent.click(emailRow('a1')!);
      fireEvent.click(screen.getByRole('link', { name: 'Sign in to PayFlow' }));
      await settle();
    }

    it('opens in place of the Inbox', async () => {
      await openBrowser();
      expect(screen.getByRole('region', { name: 'Browser' })).toBeTruthy();
      expect(screen.queryByRole('region', { name: 'Inbox' })).toBeNull();
    });

    it('turns the desk keys off while it is open', async () => {
      await openBrowser();
      fireEvent.keyDown(window, { key: 's' });
      fireEvent.keyDown(window, { key: 'r' });
      await settle();
      expect(verdictCalls()).toEqual([]);
    });

    it('Sign in sends signed_in, then the Inbox comes back with the feedback card', async () => {
      await openBrowser();
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
      await settle();

      expect(verdictCalls().map((call) => (call.body as { verdict: string }).verdict)).toEqual(['signed_in']);
      expect(screen.queryByRole('region', { name: 'Browser' })).toBeNull();
      expect(screen.getByRole('region', { name: 'Inbox' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'NEXT EMAIL' })).toBeTruthy();
    });

    it('stays shut for an ordinary email whose link has a page (Day 1 d1-password-expiry)', async () => {
      const loginPage = scenarioFor;
      scenarioFor = (attemptId) => ({ ...loginPage(attemptId), kind: 'email' });
      await startDay();
      fireEvent.click(emailRow('a1')!);
      fireEvent.click(screen.getByRole('link', { name: 'Sign in to PayFlow' }));
      await settle();
      expect(screen.queryByRole('region', { name: 'Browser' })).toBeNull();
      expect(screen.getByRole('region', { name: 'Inbox' })).toBeTruthy();
    });

    it('Esc closes it without a verdict', async () => {
      await openBrowser();
      expect(screen.getByRole('region', { name: 'Browser' })).toBeTruthy();
      fireEvent.keyDown(window, { key: 'Escape' });
      await settle();

      expect(screen.queryByRole('region', { name: 'Browser' })).toBeNull();
      expect(screen.getByRole('region', { name: 'Inbox' })).toBeTruthy();
      expect(verdictCalls()).toEqual([]);
    });
  });
});
