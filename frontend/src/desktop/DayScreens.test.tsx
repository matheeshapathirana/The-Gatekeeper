import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchProgress, type DaySummary } from '@/api/game';
import { DayEndScreen } from './DayEndScreen';
import { DayStartScreen } from './DayStartScreen';

vi.mock('@/api/game');

const progressMock = vi.mocked(fetchProgress);

const passed: DaySummary = {
  status: 'passed',
  failReason: null,
  score: 1412,
  breach: 40,
  correct: 6,
  decided: 8,
  total: 9,
  missed: 1,
};
const breached: DaySummary = { ...passed, status: 'failed', failReason: 'breach', breach: 100 };

beforeEach(() => {
  progressMock.mockReset();
  progressMock.mockResolvedValue({ unlockedDay: 2 });
});

afterEach(cleanup);

const tile = (day: number) => screen.getByRole('button', { name: new RegExp(`^Day ${day}\\b`, 'i') }) as HTMLButtonElement;
const flush = () => act(async () => {});

describe('DayStartScreen', () => {
  it('enables the days up to unlockedDay and starts the one picked', async () => {
    const onStart = vi.fn();
    render(<DayStartScreen starting={false} error={null} onStart={onStart} />);
    await flush();

    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true');
    expect(tile(1).disabled).toBe(false);
    expect(tile(2).disabled).toBe(false);
    fireEvent.click(tile(2));

    expect(onStart).toHaveBeenCalledExactlyOnceWith(2);
  });

  it('names all five days and says locked in words', async () => {
    render(<DayStartScreen starting={false} error={null} onStart={vi.fn()} />);
    await flush();

    expect(tile(1).textContent).toContain('Obvious scams');
    expect(tile(2).textContent).toContain('Lookalike links');
    expect(tile(3).textContent).toContain('Fake login pages');
    expect(tile(4).textContent).toContain('Attachments');
    expect(tile(5).textContent).toContain('Everything mixed');
    for (const day of [3, 4, 5]) {
      expect(tile(day).disabled).toBe(true);
      expect(tile(day).textContent).toMatch(/locked/i);
    }
    expect(tile(2).textContent).not.toMatch(/locked/i);
  });

  it('disables every day while starting, and keeps focus inside', async () => {
    render(<DayStartScreen starting error={null} onStart={vi.fn()} />);
    await flush();
    expect([1, 2, 3, 4, 5].every((day) => tile(day).disabled)).toBe(true);
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });

  it('leaves only Day 1 open when the progress fails to load', async () => {
    progressMock.mockRejectedValue(new Error('down'));
    render(<DayStartScreen starting={false} error={null} onStart={vi.fn()} />);
    await flush();

    expect(screen.getByText("Couldn't load your progress")).toBeTruthy();
    expect(tile(1).disabled).toBe(false);
    expect([2, 3, 4, 5].every((day) => tile(day).disabled)).toBe(true);
  });

  it('announces a start error', async () => {
    render(<DayStartScreen starting={false} error="Day 2 is locked." onStart={vi.fn()} />);
    await flush();
    expect(screen.getByRole('alert').textContent).toBe('Day 2 is locked.');
  });

  it('moves focus to the first day on mount, and gives it back on unmount', async () => {
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();

    const { unmount } = render(<DayStartScreen starting={false} error={null} onStart={vi.fn()} />);
    await flush();
    expect(document.activeElement).toBe(tile(1));

    unmount();
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });
});

type EndProps = Parameters<typeof DayEndScreen>[0];

function renderEnd(change: Partial<EndProps> = {}) {
  const props: EndProps = {
    day: 3,
    summary: passed,
    error: null,
    onRetryFinish: vi.fn(),
    onReplay: vi.fn(),
    onNextDay: vi.fn(),
    onBack: vi.fn(),
    ...change,
  };
  const view = render(<DayEndScreen {...props} />);
  return { ...view, props };
}

const button = (name: string) => screen.getByRole('button', { name });
const noButton = (name: string) => screen.queryByRole('button', { name });

describe('DayEndScreen', () => {
  it('shows a passed day with its numbers and the next day', () => {
    renderEnd();

    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true');
    expect(screen.getByText('DAY PASSED')).toBeTruthy();
    expect(screen.getByText('1,412')).toBeTruthy();
    expect(screen.getByText('6 of 8')).toBeTruthy();
    expect(screen.getByTestId('missed').textContent).toContain('1');
    expect(button('START DAY 4')).toBeTruthy();
  });

  it('shows a breached day with its reason and no next day', () => {
    renderEnd({ summary: breached });

    expect(screen.getByText('DAY FAILED')).toBeTruthy();
    expect(screen.getByText('Ravenmoor has been breached.')).toBeTruthy();
    expect(noButton('START DAY 4')).toBeNull();
    expect(button('RETRY DAY 3')).toBeTruthy();
  });

  it('shows the ransomware reason', () => {
    renderEnd({ summary: { ...breached, failReason: 'ransomware' } });
    expect(screen.getByText('The files were never recovered.')).toBeTruthy();
  });

  it('offers no next day after Day 5, even when passed', () => {
    renderEnd({ day: 5 });
    expect(screen.getByText('DAY PASSED')).toBeTruthy();
    expect(noButton('START DAY 6')).toBeNull();
  });

  it('shows a loading line while the summary loads', () => {
    renderEnd({ summary: null });
    expect(screen.getByText(/adding up your day/i)).toBeTruthy();
    expect(noButton('RETRY DAY 3')).toBeNull();
  });

  it('shows the save error with a retry', () => {
    const { props } = renderEnd({ summary: null, error: 'Network down' });

    expect(screen.getByText("Couldn't save your result")).toBeTruthy();
    fireEvent.click(button('RETRY'));
    expect(props.onRetryFinish).toHaveBeenCalledOnce();
  });

  it('calls each handler from its button', () => {
    const { props } = renderEnd();

    fireEvent.click(button('RETRY DAY 3'));
    fireEvent.click(button('START DAY 4'));
    fireEvent.click(button('BACK TO OFFICE'));

    expect(props.onReplay).toHaveBeenCalledOnce();
    expect(props.onNextDay).toHaveBeenCalledOnce();
    expect(props.onBack).toHaveBeenCalledOnce();
  });

  it('focuses the card while loading, and gives focus back when it closes', () => {
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();

    const { unmount } = renderEnd({ summary: null });
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);

    unmount();
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it('moves focus to its first button once the summary is there', () => {
    const { rerender, props } = renderEnd({ summary: null });
    rerender(<DayEndScreen {...props} summary={passed} />);

    const first = screen.getByRole('dialog').querySelector('button');
    expect(first).not.toBeNull();
    expect(document.activeElement).toBe(first);
  });
});
