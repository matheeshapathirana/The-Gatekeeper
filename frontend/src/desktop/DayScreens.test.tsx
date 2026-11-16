import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchProgress, type DaySummary, type Progress } from '@/api/game';
import { DayEndScreen } from './DayEndScreen';
import { DayStartScreen } from './DayStartScreen';
import { hasSeenHowToPlay, markHowToPlaySeen } from './howToPlaySeen';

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

const noPlay: Progress = {
  unlockedDay: 2,
  days: [1, 2, 3, 4, 5].map((day) => ({ day, emailCount: 6, clockSeconds: 180, passed: false, bestScore: 0 })),
  topics: (['sender', 'links', 'login_page', 'attachments', 'pressure'] as const).map((topic) => ({ topic, correct: 0, decided: 0 })),
  weakestTopic: null,
  leaderboardScore: 0,
};

beforeEach(() => {
  localStorage.clear();
  markHowToPlaySeen(7);
  progressMock.mockReset();
  progressMock.mockResolvedValue(noPlay);
});

afterEach(cleanup);

const tile = (day: number) => screen.getByRole('button', { name: new RegExp(`^Day ${day}\\b`, 'i') }) as HTMLButtonElement;
const flush = () => act(async () => {});

describe('DayStartScreen', () => {
  it('enables the days up to unlockedDay and starts the one picked', async () => {
    const onStart = vi.fn();
    render(<DayStartScreen playerId={7} starting={false} error={null} onStart={onStart} />);
    await flush();

    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true');
    expect(tile(1).disabled).toBe(false);
    expect(tile(2).disabled).toBe(false);
    fireEvent.click(tile(2));

    expect(onStart).toHaveBeenCalledExactlyOnceWith(2);
  });

  it('names all five days and says locked in words', async () => {
    render(<DayStartScreen playerId={7} starting={false} error={null} onStart={vi.fn()} />);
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
    render(<DayStartScreen playerId={7} starting error={null} onStart={vi.fn()} />);
    await flush();
    expect([1, 2, 3, 4, 5].every((day) => tile(day).disabled)).toBe(true);
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });

  it('leaves only Day 1 open when the progress fails to load', async () => {
    progressMock.mockRejectedValue(new Error('down'));
    render(<DayStartScreen playerId={7} starting={false} error={null} onStart={vi.fn()} />);
    await flush();

    expect(screen.getByText("Couldn't load your progress")).toBeTruthy();
    expect(tile(1).disabled).toBe(false);
    expect([2, 3, 4, 5].every((day) => tile(day).disabled)).toBe(true);
  });

  it('shows best scores, topic accuracy and the weakest topic once the player has played', async () => {
    progressMock.mockResolvedValue({
      ...noPlay,
      days: noPlay.days.map((d) => (d.day === 1 ? { ...d, passed: true, bestScore: 1412 } : d)),
      topics: noPlay.topics.map((t) => (t.topic === 'links' ? { ...t, correct: 2, decided: 5 } : t)),
      weakestTopic: 'links',
      leaderboardScore: 1412,
    });
    render(<DayStartScreen playerId={7} starting={false} error={null} onStart={vi.fn()} />);
    await flush();

    expect(tile(1).textContent).toContain('Best 1,412');
    expect(tile(2).textContent).not.toContain('Best');
    expect(screen.getByTestId('leaderboard-score').textContent).toBe('1,412');
    expect(screen.getByTestId('weakest').textContent).toBe('You keep missing lookalike links.');
    expect(screen.getByText('2 of 5 right')).toBeTruthy();
    expect(screen.queryByText('Senders')).toBeNull();
  });

  it('shows no progress panel for a player who has not played', async () => {
    render(<DayStartScreen playerId={7} starting={false} error={null} onStart={vi.fn()} />);
    await flush();
    expect(screen.queryByRole('region', { name: 'Your progress' })).toBeNull();
  });

  it('announces a start error', async () => {
    render(<DayStartScreen playerId={7} starting={false} error="Day 2 is locked." onStart={vi.fn()} />);
    await flush();
    expect(screen.getByRole('alert').textContent).toBe('Day 2 is locked.');
  });

  it('moves focus to the first day on mount, and gives it back on unmount', async () => {
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();

    const { unmount } = render(<DayStartScreen playerId={7} starting={false} error={null} onStart={vi.fn()} />);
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
    expect(screen.getByText('PASSED')).toBeTruthy();
    expect(screen.getByText('1,412')).toBeTruthy();
    expect(screen.getByText('6 of 8')).toBeTruthy();
    expect(screen.getByTestId('missed').textContent).toContain('1');
    expect(button('START DAY 4')).toBeTruthy();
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

describe('how to play', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  const card = () => screen.queryByRole('dialog', { name: /how to play/i });
  const start = (playerId: number | null = 7) =>
    render(<DayStartScreen playerId={playerId} starting={false} error={null} onStart={vi.fn()} />);
  const played: Progress = { ...noPlay, topics: noPlay.topics.map((t, i) => (i === 0 ? { ...t, decided: 2, correct: 1 } : t)) };

  it('opens once for a player who has never decided an email', async () => {
    start();
    expect(card()).toBeNull(); // not before the progress reply
    await flush();
    expect(card()).not.toBeNull();
    expect(screen.getByRole('dialog', { name: /your week/i, hidden: true }).hasAttribute('inert')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    expect(card()).toBeNull();
    expect(hasSeenHowToPlay(7)).toBe(true);
    cleanup();
    start();
    await flush();
    expect(card()).toBeNull(); // seen: never again
  });

  it('stays closed for a returning player, and when progress fails', async () => {
    progressMock.mockResolvedValue(played);
    start();
    await flush();
    expect(card()).toBeNull();
    cleanup();
    progressMock.mockRejectedValue(new Error('down'));
    start();
    await flush();
    expect(card()).toBeNull();
  });

  it('still shows for a second never-played player on the same browser', async () => {
    markHowToPlaySeen(7);
    start(8);
    await flush();
    expect(card()).not.toBeNull();
  });

  it('reopens from the button, even while a day is starting, and Esc closes it', async () => {
    markHowToPlaySeen(7);
    render(<DayStartScreen playerId={7} starting error={null} onStart={vi.fn()} />);
    await flush();
    fireEvent.keyDown(window, { key: 'Escape' }); // closed: nothing happens
    expect(card()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /how to play/i }));
    expect(card()).not.toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(card()).toBeNull();
  });

  it('does not reopen when the progress reply lands after a manual open and close', async () => {
    let reply!: (p: Progress) => void;
    progressMock.mockReturnValue(new Promise((r) => (reply = r)));
    start();
    fireEvent.click(screen.getByRole('button', { name: /how to play/i }));
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    await act(async () => reply(noPlay));
    expect(card()).toBeNull();
  });

  it('works when storage throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    start();
    await flush();
    expect(card()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    expect(card()).toBeNull();
    expect(tile(1).disabled).toBe(false);
  });
});
