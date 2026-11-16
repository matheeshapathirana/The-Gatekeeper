import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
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
  it('shows accuracy, the weakest topic, topic tallies and each decision', async () => {
    reportMock.mockResolvedValue(base);
    render(<DayReport attemptId="a1" />);

    expect(screen.getByRole('status')).toBeTruthy();
    expect((await screen.findByTestId('accuracy')).textContent).toContain('17%');
    expect(reportMock).toHaveBeenCalledWith('a1');
    expect(screen.getByTestId('weakest').textContent).toBe('You keep missing lookalike links.');
    expect(screen.getByText('Pressure tactics')).toBeTruthy();
    expect(screen.queryByText('Senders')).toBeNull(); // no decisions in that topic
    expect(screen.getByText('Reset your password')).toBeTruthy();
    expect(screen.getByText('Team lunch')).toBeTruthy();
  });

  it('lists missed red flags only for a wrong decision', async () => {
    reportMock.mockResolvedValue(base);
    render(<DayReport attemptId="a1" />);
    await screen.findByTestId('accuracy');

    fireEvent.click(screen.getByText('Reset your password'));
    expect(screen.getByText('The link goes to a lookalike domain.')).toBeTruthy();
    expect(screen.getByText('The real domain is different.')).toBeTruthy();
    expect(screen.getAllByText('Red flags you missed')).toHaveLength(1);
  });

  it('shows no weakest-topic note when there is none', async () => {
    reportMock.mockResolvedValue({ ...base, weakestTopic: null });
    render(<DayReport attemptId="a1" />);
    await screen.findByTestId('accuracy');
    expect(screen.queryByTestId('weakest')).toBeNull();
  });

  it('says so when the report cannot be loaded', async () => {
    reportMock.mockRejectedValue(new Error('nope'));
    render(<DayReport attemptId="a1" />);
    await act(async () => {});
    expect(screen.getByRole('alert').textContent).toContain("Couldn't load the full report");
  });
});
