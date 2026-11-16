import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DaySummary } from '@/api/game';
import { DayEndScreen } from './DayEndScreen';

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

afterEach(cleanup);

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
    expect(screen.getByText('PASSED')).toBeTruthy();
    expect(screen.getByText('1,412')).toBeTruthy();
    expect(screen.getByText('6 of 8')).toBeTruthy();
    expect(screen.getByTestId('missed').textContent).toContain('1');
    expect(button('START DAY 4')).toBeTruthy();
  });

  it('disables every button while the next day starts, keeping focus in the dialog', () => {
    const { rerender, props } = renderEnd();
    expect(document.activeElement).toBe(button('START DAY 4'));

    rerender(<DayEndScreen {...props} starting />);
    for (const name of ['START DAY 4', 'REPLAY DAY 3', 'BACK TO OFFICE']) {
      expect((button(name) as HTMLButtonElement).disabled).toBe(true);
    }
    expect(screen.getByRole('status').textContent).toBe('Opening the inbox…');
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });

  it('shows a breached day with its reason and no next day', () => {
    renderEnd({ summary: breached });

    expect(screen.getByText('FAILED')).toBeTruthy();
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
    expect(screen.getByText('PASSED')).toBeTruthy();
    expect(noButton('START DAY 6')).toBeNull();
  });

  it('shows a loading line while the summary loads', () => {
    renderEnd({ summary: null });
    expect(screen.getByText(/adding up your day/i)).toBeTruthy();
    expect(noButton('REPLAY DAY 3')).toBeNull();
  });

  it('shows the save error with a retry', () => {
    const { props } = renderEnd({ summary: null, error: 'Network down' });

    expect(screen.getByText("Couldn't save your result")).toBeTruthy();
    fireEvent.click(button('RETRY'));
    expect(props.onRetryFinish).toHaveBeenCalledOnce();
  });

  it('calls each handler from its button', () => {
    const { props } = renderEnd();

    fireEvent.click(button('REPLAY DAY 3'));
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

  it('moves focus to the main action once the summary is there', () => {
    const { rerender, props } = renderEnd({ summary: null });
    rerender(<DayEndScreen {...props} summary={passed} />);

    expect(document.activeElement).toBe(button('START DAY 4'));
  });

  it('focuses the replay button when there is no next day to start', () => {
    renderEnd({ summary: breached });
    expect(document.activeElement).toBe(button('RETRY DAY 3'));
  });
});
