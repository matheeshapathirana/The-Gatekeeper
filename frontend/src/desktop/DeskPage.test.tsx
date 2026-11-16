import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DaySummary } from '@/api/game';
import { AuthProvider } from '@/auth/AuthContext';
import type { PublicScenario, VerdictResult } from '@/events/types';
import { makeResult, makeScenario } from '@/mail/testFixtures';
import { gameBus } from '@/events/gameBus';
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

const progress = {
  unlockedDay: 2,
  days: [1, 2, 3, 4, 5].map((day) => ({ day, ...rule, passed: day === 1, bestScore: day === 1 ? 640 : null })),
  topics: [],
  weakestTopic: null,
  leaderboardScore: 640,
};

type Call = { method: string; path: string; body: unknown };
let calls: Call[];
let emails: Record<string, PublicScenario[]>;
let attemptCount: number;
// When set, POST /attempts waits for it, so a test can look at the screen while a day is starting.
let startGate: Promise<void> | null;
// The email each new attempt serves; the browser tests swap in one with a login page.
let scenarioFor: (attemptId: string) => PublicScenario;
// What the ransomware routes answer; the lock screen tests swap these.
let openReply: unknown;
let answerReply: unknown;

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

/** A small fake of the game API: each start makes a new attempt with its own queue of emails. */
function fakeServer(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const path = String(input);
  const method = init.method ?? 'GET';
  const body = init.body ? JSON.parse(String(init.body)) : undefined;
  calls.push({ method, path, body });

  if (path === '/api/auth/me') return Promise.resolve(json({ user: { id: 1, email: 'ann@example.com', displayName: 'Ann Lee' } }));
  if (path === '/api/game/progress') return Promise.resolve(json(progress));
  if (path === '/api/game/leaderboard') return Promise.resolve(json({ entries: [], you: null }));
  if (method === 'POST' && path === '/api/game/attempts' && startGate) {
    const gate = startGate;
    startGate = null;
    return gate.then(() => fakeServer(input, init));
  }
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
  if (method === 'POST' && /\/attachments\/[^/]+\/open$/.test(path)) return Promise.resolve(json(openReply));
  if (method === 'POST' && /\/ransomware\/\w+\/puzzle$/.test(path)) {
    return Promise.resolve(json({ status: 'open', image: 'data:image/png;base64,abc', triesLeft: 3, secondsLeft: 60 }));
  }
  if (method === 'POST' && /\/ransomware\/\w+\/answer$/.test(path)) return Promise.resolve(json(answerReply));
  if (path.endsWith('/finish')) return Promise.resolve(json(summary));
  return Promise.reject(new Error(`unexpected ${method} ${path}`));
}

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  emails = {};
  attemptCount = 0;
  startGate = null;
  scenarioFor = (attemptId) => makeScenario({ id: `s-${attemptId}`, subject: `Subject ${attemptId}` });
  openReply = { malicious: true, incidentId: 'i1' };
  answerReply = { correct: true, triesLeft: 3, status: 'solved', breach: 10, dayFailed: false };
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

const renderDesk = () =>
  render(
    <AuthProvider>
      <DeskPage />
    </AuthProvider>,
  );

async function startDay(day = 1) {
  renderDesk();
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
    expect(screen.getByText('PASSED')).toBeTruthy();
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
    expect(screen.getByText('PASSED')).toBeTruthy();
  });

  it('ends on the clock with no verdict', async () => {
    await startDay();

    await advance(rule.clockSeconds * 1000);

    expect(finishCalls()).toEqual([{ method: 'POST', path: '/api/game/attempts/a1/finish', body: { reason: 'clock' } }]);
    expect(screen.getByText('PASSED')).toBeTruthy();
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

  it('Replay day replays the same day, and Back to office returns to the start screen', async () => {
    await startDay();
    await advance(rule.clockSeconds * 1000);

    fireEvent.click(screen.getByRole('button', { name: 'REPLAY DAY 1' }));
    await settle();
    expect(calls.filter((call) => call.path === '/api/game/attempts').at(-1)?.body).toEqual({ day: 1 });
    expect(emailRow('a2')).not.toBeNull();

    await advance(rule.clockSeconds * 1000);
    fireEvent.click(screen.getByRole('button', { name: 'BACK TO OFFICE' }));
    await settle();
    expect(screen.getByRole('dialog', { name: "THIS WEEK'S SHIFTS" })).toBeTruthy();
  });

  it('keeps the report on screen while a replay starts, instead of flashing the office', async () => {
    await startDay();
    await advance(rule.clockSeconds * 1000);

    let release!: () => void;
    startGate = new Promise((resolve) => {
      release = resolve;
    });
    fireEvent.click(screen.getByRole('button', { name: 'REPLAY DAY 1' }));
    await settle();

    expect(screen.queryByRole('dialog', { name: "THIS WEEK'S SHIFTS" })).toBeNull();
    expect(screen.getByText('Opening the inbox…')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'REPLAY DAY 1' }) as HTMLButtonElement).disabled).toBe(true);
    expect(calls.filter((call) => call.path === '/api/game/leaderboard')).toHaveLength(1);

    release();
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(emailRow('a2')).toBeTruthy();
  });

  it('locks the desk while an overlay shows', async () => {
    renderDesk();
    await settle();
    expect(deskWrapper()?.hasAttribute('inert')).toBe(true);

    fireEvent.click(tile(1));
    await settle();
    expect(deskWrapper()?.hasAttribute('inert')).toBe(false);

    await advance(rule.clockSeconds * 1000);
    expect(deskWrapper()?.hasAttribute('inert')).toBe(true);
  });

  describe('pausing', () => {
    it('freezes the clock and locks the desk until Resume', async () => {
      await startDay();
      const clockText = () => screen.getByRole('timer').textContent;

      fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
      await settle();
      expect(screen.getByRole('dialog', { name: 'PAUSED' })).toBeTruthy();
      expect(deskWrapper()?.hasAttribute('inert')).toBe(true);

      const frozen = clockText();
      await advance(rule.clockSeconds * 1000);
      expect(clockText()).toBe(frozen);
      expect(finishCalls()).toEqual([]);

      fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
      await settle();
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(deskWrapper()?.hasAttribute('inert')).toBe(false);

      await advance(rule.clockSeconds * 1000);
      expect(finishCalls()).toHaveLength(1);
    });

    it('Esc resumes', async () => {
      await startDay();
      fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
      await settle();
      fireEvent.keyDown(window, { key: 'Escape' });
      await settle();
      expect(screen.queryByRole('dialog', { name: 'PAUSED' })).toBeNull();
    });

    it('Exit to office drops the day without finishing it, and a new day can start', async () => {
      await startDay();
      fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
      await settle();
      fireEvent.click(screen.getByRole('button', { name: 'Exit to office' }));
      await settle();

      expect(screen.getByRole('dialog', { name: "THIS WEEK'S SHIFTS" })).toBeTruthy();
      expect(screen.queryByRole('dialog', { name: 'PAUSED' })).toBeNull();
      expect(finishCalls()).toEqual([]);

      fireEvent.click(tile(1));
      await settle();
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    });

    it('has no Pause button on the start screen', async () => {
      renderDesk();
      await settle();
      expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    });
  });

  it('keeps the shortcuts off under the start screen', async () => {
    renderDesk();
    await settle();
    fireEvent.keyDown(window, { key: 'j' });
    expect(calls.some((call) => call.path.endsWith('/verdicts'))).toBe(false);
    expect(screen.getByRole('dialog', { name: "THIS WEEK'S SHIFTS" })).toBeTruthy();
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

  describe('ransomware', () => {
    const verdictCalls = () => calls.filter((call) => call.path.endsWith('/verdicts'));
    const lock = () => screen.queryByRole('alertdialog');
    const trigger = async (incidentId = 'i1') => {
      act(() => gameBus.emit('ransomwareTriggered', { incidentId }));
      await settle();
    };

    it('covers the desk with the lock screen and makes the desk inert', async () => {
      await startDay();
      expect(lock()).toBeNull();

      await trigger();

      expect(lock()).not.toBeNull();
      expect(screen.getByRole('heading', { name: 'Your files have been encrypted!' })).toBeTruthy();
      expect(deskWrapper()?.hasAttribute('inert')).toBe(true);
    });

    it('turns J, K, S and R off while it is open', async () => {
      await startDay();
      await trigger();

      for (const key of ['j', 'k', 's', 'r']) fireEvent.keyDown(window, { key });
      await settle();

      expect(verdictCalls()).toEqual([]);
    });

    it('solving it removes the lock, and the clock resumes', async () => {
      await startDay();
      await advance(10_000);
      await trigger();
      expect(deskWrapper()?.hasAttribute('inert')).toBe(true);

      fireEvent.click(screen.getByRole('button', { name: '7' }));
      fireEvent.click(screen.getByRole('button', { name: 'DECRYPT FILES' }));
      await settle();

      expect(lock()).toBeNull();
      expect(deskWrapper()?.hasAttribute('inert')).toBe(false);
      expect(calls.find((call) => call.path === '/api/game/ransomware/i1/answer')?.body).toEqual({ answer: 7 });

      // The clock runs again: the rest of the day still ends it with `clock`.
      await advance(rule.clockSeconds * 1000);
      expect(finishCalls().map((call) => call.body)).toEqual([{ reason: 'clock' }]);
    });

    it('the keys work again once it is solved', async () => {
      await startDay();
      await trigger();
      fireEvent.click(screen.getByRole('button', { name: '7' }));
      fireEvent.click(screen.getByRole('button', { name: 'DECRYPT FILES' }));
      await settle();

      fireEvent.keyDown(window, { key: 'j' });
      fireEvent.keyDown(window, { key: 's' });
      await settle();

      expect(verdictCalls()).toHaveLength(1);
    });

    it('a malicious attachment click on an opened email reaches the lock screen', async () => {
      scenarioFor = (attemptId) =>
        makeScenario({ id: `s-${attemptId}`, subject: `Subject ${attemptId}`, attachment: { name: 'invoice.pdf.exe', sizeKb: 240 } });
      await startDay();
      fireEvent.click(emailRow('a1')!);

      fireEvent.click(screen.getByRole('button', { name: /invoice\.pdf\.exe/ }));
      await settle();

      expect(calls.find((call) => call.path.endsWith('/open'))).toMatchObject({
        method: 'POST',
        path: '/api/game/attempts/a1/attachments/s-a1/open',
      });
      expect(lock()).not.toBeNull();
      expect(calls.some((call) => call.path === '/api/game/ransomware/i1/puzzle')).toBe(true);
    });

    it('a harmless attachment shows its preview and no lock', async () => {
      openReply = { malicious: false, preview: 'Payslip for May' };
      scenarioFor = (attemptId) =>
        makeScenario({ id: `s-${attemptId}`, subject: `Subject ${attemptId}`, attachment: { name: 'payslip.pdf', sizeKb: 90 } });
      await startDay();
      fireEvent.click(emailRow('a1')!);

      fireEvent.click(screen.getByRole('button', { name: /payslip\.pdf/ }));
      await settle();

      expect(screen.getByText('Payslip for May')).toBeTruthy();
      expect(lock()).toBeNull();
    });

    it('a new day removes a lock left open', async () => {
      await startDay();
      await trigger();
      expect(lock()).not.toBeNull();

      act(() => gameBus.emit('dayStarted', { attemptId: 'a9', day: 1, clockSeconds: 180 }));
      await settle();

      expect(lock()).toBeNull();
    });

    it('shows the next incident after the first resolves', async () => {
      await startDay();
      await trigger('i1');
      await trigger('i2');
      expect(calls.filter((call) => call.path.endsWith('/puzzle')).map((call) => call.path)).toEqual([
        '/api/game/ransomware/i1/puzzle',
      ]);

      act(() => gameBus.emit('ransomwareResolved', { incidentId: 'i1', solved: true }));
      await settle();

      expect(lock()).not.toBeNull();
      expect(calls.filter((call) => call.path.endsWith('/puzzle')).map((call) => call.path)).toEqual([
        '/api/game/ransomware/i1/puzzle',
        '/api/game/ransomware/i2/puzzle',
      ]);
    });
  });
});
