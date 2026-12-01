// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { PublicScenario, VerdictResult } from '@/events/types';
import { AppWindow } from './AppWindow';
import { DesktopShell } from './DesktopShell';
import { formatClock } from './formatClock';
import { STATUS_IDLE } from './StatusBar';

afterEach(cleanup);

const scenario = (id: string): PublicScenario => ({
  id,
  day: 1,
  kind: 'email',
  sender: { name: 'A', address: 'a@x.com' },
  subject: 's',
  body: 'b',
  links: [],
  attachment: null,
});

const result = (score: number, breach: number): VerdictResult => ({
  correct: true,
  scoreDelta: 0,
  breachDelta: 0,
  score,
  breach,
  redFlags: [],
  explanation: '',
  dayFailed: false,
});

describe('formatClock', () => {
  it('formats m:ss and floors at zero', () => {
    expect(formatClock(180)).toBe('3:00');
    expect(formatClock(65.2)).toBe('1:06');
    expect(formatClock(-4)).toBe('0:00');
  });
});

describe('DesktopShell', () => {
  it('shows the day and clock once the day starts', () => {
    render(<DesktopShell />);
    act(() => gameBus.emit('dayStarted', { attemptId: 'a', day: 2, clockSeconds: 210 }));

    expect(screen.getByTestId('hud-day').textContent).toBe('2');
    expect(screen.getByRole('timer').textContent).toContain('3:30');
  });

  it('counts unread emails: arrivals up, opened down', () => {
    render(<DesktopShell />);
    act(() => {
      gameBus.emit('emailArrived', { scenario: scenario('e1') });
      gameBus.emit('emailArrived', { scenario: scenario('e2') });
    });
    expect(screen.getByTestId('hud-unread').textContent).toBe('2');

    act(() => gameBus.emit('emailOpened', { scenarioId: 'e1', openedAt: 1 }));
    expect(screen.getByTestId('hud-unread').textContent).toBe('1');
  });

  it('updates score and breach from a verdict, and clamps the meter', () => {
    render(<DesktopShell />);
    act(() => gameBus.emit('verdictResolved', { scenarioId: 'e1', result: result(1240, 35) }));

    expect(screen.getByTestId('hud-score').textContent).toBe('1,240');
    expect(screen.getByRole('meter').getAttribute('aria-valuenow')).toBe('35');

    act(() => gameBus.emit('breachChanged', { breach: 140 }));
    expect(screen.getByRole('meter').getAttribute('aria-valuenow')).toBe('100');
  });

  it('names the day topic under the day number', () => {
    render(<DesktopShell />);
    act(() => gameBus.emit('dayStarted', { attemptId: 'a', day: 3, clockSeconds: 210 }));
    expect(screen.getByText('Fake login pages')).toBeTruthy();
  });

  it('shows the points a decision earned next to the score, and none for a loss', () => {
    render(<DesktopShell />);
    expect(screen.queryByTestId('hud-delta')).toBeNull();

    act(() => gameBus.emit('verdictResolved', { scenarioId: 'e1', result: { ...result(100, 0), scoreDelta: 100 } }));
    expect(screen.getByTestId('hud-delta').textContent).toBe('+100');

    act(() => gameBus.emit('verdictResolved', { scenarioId: 'e2', result: { ...result(50, 10), scoreDelta: -50 } }));
    expect(screen.queryByTestId('hud-delta')).toBeNull();
  });

  it('shows the hovered link in the status bar and clears it', () => {
    render(<DesktopShell />);
    const bar = screen.getByRole('status');
    expect(bar.textContent).toBe(STATUS_IDLE);

    act(() => gameBus.emit('linkHovered', { url: 'https://payflow-verify.net/login' }));
    expect(bar.textContent).toBe('https://payflow-verify.net/login');
    expect(screen.getByText('payflow-verify.net').tagName).toBe('STRONG');
    expect(screen.getByText('REAL DESTINATION')).toBeTruthy();

    act(() => gameBus.emit('linkHovered', { url: null }));
    expect(bar.textContent).toBe(STATUS_IDLE);
  });

  it('opens and closes the Rulebook with the official domains', () => {
    render(<DesktopShell />);
    expect(screen.queryByText('payflow.com')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Rulebook' }));
    expect(screen.getByText('payflow.com')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close Rulebook' }));
    expect(screen.queryByText('payflow.com')).toBeNull();
  });

  it('Leaderboard and Rulebook share one side panel', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<DesktopShell />);
    const leaderboard = screen.getByRole('button', { name: 'Leaderboard' });
    const rulebook = screen.getByRole('button', { name: 'Rulebook' });

    fireEvent.click(leaderboard);
    expect(screen.getByRole('region', { name: 'Leaderboard' })).toBeTruthy();
    expect(leaderboard.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(rulebook);
    expect(screen.getByRole('region', { name: 'Rulebook' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Leaderboard' })).toBeNull();
    expect(leaderboard.getAttribute('aria-pressed')).toBe('false');
    vi.unstubAllGlobals();
  });
});

describe('DesktopShell Achievements', () => {
  it('the dock button opens, toggles and swaps with the Leaderboard', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<DesktopShell />);
    const achievements = screen.getByRole('button', { name: 'Achievements' });
    const leaderboard = screen.getByRole('button', { name: 'Leaderboard' });
    expect(achievements.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(achievements);
    expect(screen.getByRole('region', { name: 'Achievements' })).toBeTruthy();
    expect(achievements.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(leaderboard);
    expect(screen.getByRole('region', { name: 'Leaderboard' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Achievements' })).toBeNull();
    expect(achievements.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(achievements);
    fireEvent.click(achievements);
    expect(screen.queryByRole('region', { name: 'Achievements' })).toBeNull();
    vi.unstubAllGlobals();
  });

  it('toggles audio mute state from the HUD button and persists to localStorage', () => {
    localStorage.clear();
    render(<DesktopShell />);

    const muteBtn = screen.getByRole('button', { name: 'Mute audio' });
    expect(muteBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(muteBtn);
    const unmuteBtn = screen.getByRole('button', { name: 'Unmute audio' });
    expect(unmuteBtn.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('gatekeeper.muted')).toBe('1');

    fireEvent.click(unmuteBtn);
    expect(screen.getByRole('button', { name: 'Mute audio' }).getAttribute('aria-pressed')).toBe('false');
    expect(localStorage.getItem('gatekeeper.muted')).toBe('0');
  });
});

describe('AppWindow', () => {
  it('bare has no visible title bar but keeps its accessible name', () => {
    render(<AppWindow title="Inbox" bare>content</AppWindow>);
    expect(screen.getByRole('region', { name: 'Inbox' })).toBeTruthy();
    expect(screen.queryByText('Inbox')).toBeNull();
    expect(screen.getByText('content')).toBeTruthy();
  });
});
