// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchReport, type DayReport as Report } from '@/api/game';
import { DayReport } from './DayReport';

vi.mock('@/api/game');
const reportMock = vi.mocked(fetchReport);

const base: Report = {
  status: 'passed',
  failReason: null,
  score: 500,
  breach: 25,
  correct: 1,
  decided: 2,
  total: 6,
  missed: 4,
  day: 1,
  accuracy: 17,
  weakestTopic: 'links',
  categories: [
    { topic: 'sender', correct: 0, decided: 0 },
    { topic: 'links', correct: 0, decided: 1 },
    { topic: 'pressure', correct: 1, decided: 1 },
  ],
  decisions: [
    {
      scenarioId: 'd1-a',
      sender: 'IT Desk',
      subject: 'Reset your password',
      isPhishing: true,
      verdict: 'safe',
      correct: false,
      scoreDelta: -50,
      missedFlags: [{ category: 'links', text: 'The link goes to a lookalike domain.' }],
      explanation: 'The real domain is different.',
    },
    {
      scenarioId: 'd1-b',
      sender: 'HR',
      subject: 'Team lunch',
      isPhishing: false,
      verdict: 'safe',
      correct: true,
      scoreDelta: 100,
      missedFlags: [],
      explanation: 'A normal internal email.',
    },
  ],
};

beforeEach(() => {
  reportMock.mockReset();
});
afterEach(cleanup);

describe('DayReport', () => {
  it('shows each decision with its sender, verdict and points', async () => {
    reportMock.mockResolvedValue(base);
    render(<DayReport attemptId="a1" />);

    expect(screen.getByRole('status')).toBeTruthy();
    expect(await screen.findByText('Reset your password')).toBeTruthy();
    expect(reportMock).toHaveBeenCalledWith('a1');
    expect(screen.getByText('IT Desk')).toBeTruthy();
    expect(screen.getByText('Team lunch')).toBeTruthy();
    expect(screen.getAllByText('SAFE')).toHaveLength(2);
    expect(screen.getByText('−50')).toBeTruthy();
    expect(screen.getByText('+100')).toBeTruthy();
  });

  it('shows the accuracy of every topic, the weakest one marked, and a note for the unseen ones', async () => {
    reportMock.mockResolvedValue(base);
    render(<DayReport attemptId="a1" />);
    await screen.findByText('Reset your password');

    expect(screen.getByRole('progressbar', { name: 'Pressure tactics' }).getAttribute('aria-valuenow')).toBe('100');
    expect(screen.getByRole('progressbar', { name: 'Links' }).getAttribute('aria-valuenow')).toBe('0');
    expect(screen.getAllByText('WEAKEST')).toHaveLength(1);
    expect(screen.getAllByText('not seen today')).toHaveLength(3);
    expect(screen.getByRole('progressbar', { name: 'Senders' }).getAttribute('aria-valuenow')).toBeNull();
  });

  it('puts the weakest topic and its advice on the sticky note', async () => {
    reportMock.mockResolvedValue(base);
    render(<DayReport attemptId="a1" />);
    await screen.findByText('Reset your password');

    expect(screen.getByText('Weakest topic: Links')).toBeTruthy();
    expect(screen.getByTestId('weakest').textContent).toBe('You keep missing lookalike links.');
  });

  it('shows what was missed only for a wrong decision', async () => {
    reportMock.mockResolvedValue(base);
    render(<DayReport attemptId="a1" />);
    await screen.findByText('Reset your password');

    expect(screen.getAllByText('MISSED')).toHaveLength(1);
    expect(screen.getByText('The link goes to a lookalike domain.')).toBeTruthy();
  });

  it('falls back to the explanation when a wrong decision has no missed red flags', async () => {
    const [wrong, right] = base.decisions;
    reportMock.mockResolvedValue({ ...base, decisions: [{ ...wrong!, missedFlags: [] }, right!] });
    render(<DayReport attemptId="a1" />);
    expect(await screen.findByText('The real domain is different.')).toBeTruthy();
  });

  it('shows no weakest-topic note when there is none', async () => {
    reportMock.mockResolvedValue({ ...base, weakestTopic: null });
    render(<DayReport attemptId="a1" />);
    await screen.findByText('Reset your password');
    expect(screen.queryByTestId('weakest')).toBeNull();
    expect(screen.queryByText('WEAKEST')).toBeNull();
  });

  it('says so when the report cannot be loaded', async () => {
    reportMock.mockRejectedValue(new Error('nope'));
    render(<DayReport attemptId="a1" />);
    await act(async () => {});
    expect(screen.getByRole('alert').textContent).toContain("Couldn't load the full report");
  });
});
