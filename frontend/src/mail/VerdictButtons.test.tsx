// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import type { InboxRow } from './inboxState';
import { makeScenario } from './testFixtures';
import { VerdictButtons } from './VerdictButtons';

const OPENED = new Date(2026, 9, 29, 9, 14).getTime();

let given: GameEvents['verdictGiven'][];
let off: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(OPENED);
  given = [];
  off = gameBus.on('verdictGiven', (payload) => given.push(payload));
});

afterEach(() => {
  off();
  cleanup();
  vi.useRealTimers();
});

const row = (change: Partial<InboxRow> = {}): InboxRow => ({
  scenario: makeScenario({ id: 's1' }),
  arrivedAt: '09:14',
  openedAt: OPENED,
  verdict: null,
  result: null,
  error: null,
  ...change,
});

const safe = () => screen.getByRole('button', { name: 'SAFE' });
const report = () => screen.getByRole('button', { name: 'REPORT PHISH' });

describe('VerdictButtons', () => {
  it('SAFE emits verdictGiven with the seconds since opening', () => {
    render(<VerdictButtons row={row()} />);
    vi.advanceTimersByTime(12_345);
    fireEvent.click(safe());
    expect(given).toEqual([{ scenarioId: 's1', verdict: 'safe', seconds: 12.345 }]);
  });

  it('REPORT PHISH emits verdict "report"', () => {
    render(<VerdictButtons row={row()} />);
    fireEvent.click(report());
    expect(given).toEqual([{ scenarioId: 's1', verdict: 'report', seconds: 0 }]);
  });

  it('seconds never goes below 0', () => {
    render(<VerdictButtons row={row()} />);
    vi.setSystemTime(OPENED - 5_000);
    fireEvent.click(safe());
    expect(given[0]!.seconds).toBe(0);
  });

  it('seconds never exceeds 3600', () => {
    render(<VerdictButtons row={row()} />);
    vi.advanceTimersByTime(2 * 60 * 60 * 1000);
    fireEvent.click(safe());
    expect(given[0]!.seconds).toBe(3600);
  });

  it('both buttons are disabled once the row has a verdict', () => {
    render(<VerdictButtons row={row({ verdict: 'safe' })} />);
    expect((safe() as HTMLButtonElement).disabled).toBe(true);
    expect((report() as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows the row error in an alert', () => {
    render(<VerdictButtons row={row({ error: "We can't reach the server. Check your connection and try again." })} />);
    expect(screen.getByRole('alert').textContent).toContain("We can't reach the server");
  });
});
