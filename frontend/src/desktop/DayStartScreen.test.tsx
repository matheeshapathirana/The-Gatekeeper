import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAchievements, fetchLeaderboard, fetchProgress, type Leaderboard, type Progress } from '@/api/game';
import { DayStartScreen } from './DayStartScreen';
import { hasSeenHowToPlay, markHowToPlaySeen } from './howToPlaySeen';
import { boardRows } from './office/LeaderboardBoard';

vi.mock('@/api/game');

const progressMock = vi.mocked(fetchProgress);
const boardMock = vi.mocked(fetchLeaderboard);
const achievementsMock = vi.mocked(fetchAchievements);

function makeProgress(change: Partial<Progress> = {}): Progress {
  const unlockedDay = change.unlockedDay ?? 2;
  return {
    unlockedDay,
    days: [1, 2, 3, 4, 5].map((day) => ({
      day,
      emailCount: 8,
      clockSeconds: 210,
      passed: day < unlockedDay,
      bestScore: day < unlockedDay ? 600 + day * 40 : 0,
    })),
    topics: [],
    weakestTopic: null,
    leaderboardScore: 0,
    ...change,
  };
}

const entry = (rank: number, you = false) => ({
  rank,
  displayName: you ? 'Ann Lee' : `Player ${rank}`,
  score: 5000 - rank * 100,
  you,
});

beforeEach(() => {
  localStorage.clear();
  // The first-visit card has its own tests below; the rest of the office tests start with it seen.
  markHowToPlaySeen(7);
  progressMock.mockReset();
  progressMock.mockResolvedValue(makeProgress());
  achievementsMock.mockReset();
  achievementsMock.mockResolvedValue({ achievements: [], rank: null, leaderboardScore: 0, displayName: 'Ann Lee' });
  boardMock.mockReset();
  boardMock.mockResolvedValue({ entries: [entry(1), entry(2, true)], you: null });
});

afterEach(cleanup);

const tile = (day: number) =>
  screen.getByRole('button', { name: new RegExp(`^Day ${day}\\b`, 'i') }) as HTMLButtonElement;
const startButton = () => screen.getByRole('button', { name: /^(start|replay) day/i }) as HTMLButtonElement;
const coach = () => screen.getByRole('complementary', { name: "Coach's note" });
const flush = () => act(async () => {});

async function renderOffice(props: Partial<Parameters<typeof DayStartScreen>[0]> = {}) {
  const view = render(<DayStartScreen playerId={7} starting={false} error={null} onStart={vi.fn()} {...props} />);
  await flush();
  return view;
}

describe('DayStartScreen', () => {
  it('enables the days up to unlockedDay and starts the one picked', async () => {
    const onStart = vi.fn();
    await renderOffice({ onStart });

    expect(screen.getByRole('dialog', { name: "THIS WEEK'S SHIFTS" }).getAttribute('aria-modal')).toBe('true');
    expect(tile(1).disabled).toBe(false);
    expect(tile(2).disabled).toBe(false);
    fireEvent.click(tile(1));

    expect(onStart).toHaveBeenCalledExactlyOnceWith(1);
  });

  it('names all five days and says locked in words', async () => {
    await renderOffice();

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

  it('stamps passed days with their best score and marks the next one', async () => {
    progressMock.mockResolvedValue(makeProgress({ unlockedDay: 3 }));
    await renderOffice();

    expect(tile(1).textContent).toContain('PASSED');
    expect(tile(1).textContent).toContain('640 pts');
    expect(tile(1).getAttribute('aria-label')).toMatch(/passed, best 640 points/);
    expect(tile(3).textContent).toContain('UP NEXT');
    expect(screen.getByText('2 of 5 days cleared')).toBeTruthy();
  });

  it('starts the next day from the main button, with its length and email count', async () => {
    const onStart = vi.fn();
    progressMock.mockResolvedValue(makeProgress({ unlockedDay: 3 }));
    await renderOffice({ onStart });

    expect(startButton().textContent).toMatch(/start day 3/i);
    expect(startButton().textContent).toContain('3:30 shift · 8 emails');
    fireEvent.click(startButton());
    expect(onStart).toHaveBeenCalledExactlyOnceWith(3);
  });

  it('offers a replay of day 5 once the whole week is cleared', async () => {
    const progress = makeProgress({ unlockedDay: 5 });
    progress.days[4] = { ...progress.days[4]!, passed: true, bestScore: 900 };
    progressMock.mockResolvedValue(progress);
    await renderOffice();

    expect(startButton().textContent).toMatch(/replay day 5/i);
    expect(screen.getByText('5 of 5 days cleared')).toBeTruthy();
  });

  it('disables every day while starting, and keeps focus inside', async () => {
    await renderOffice({ starting: true });

    expect([1, 2, 3, 4, 5].every((day) => tile(day).disabled)).toBe(true);
    expect(startButton().disabled).toBe(true);
    expect(screen.getByText('Opening the inbox…')).toBeTruthy();
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });

  it('leaves only Day 1 open when the progress fails to load', async () => {
    progressMock.mockRejectedValue(new Error('down'));
    await renderOffice();

    expect(screen.getByText("Couldn't load your progress")).toBeTruthy();
    expect(tile(1).disabled).toBe(false);
    expect([2, 3, 4, 5].every((day) => tile(day).disabled)).toBe(true);
    expect(startButton().textContent).toMatch(/start day 1/i);
  });

  it('waits for the progress before anything can start, then puts focus on START', async () => {
    let answer!: (progress: Progress) => void;
    progressMock.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await renderOffice();

    const waiting = screen.getByRole('button', { name: /^start loading your week/i }) as HTMLButtonElement;
    expect(waiting.disabled).toBe(true);
    expect(tile(1).disabled).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole('dialog'));

    await act(async () => answer(makeProgress({ unlockedDay: 3 })));
    expect(startButton().textContent).toMatch(/start day 3/i);
    expect(document.activeElement).toBe(startButton());
  });

  it('keeps focus in the office while a start is under way, and gives it back to START', async () => {
    const { rerender } = await renderOffice();
    expect(document.activeElement).toBe(startButton());

    rerender(<DayStartScreen playerId={7} starting error={null} onStart={vi.fn()} />);
    expect(document.activeElement).toBe(screen.getByRole('dialog'));

    rerender(<DayStartScreen playerId={7} starting={false} error="Day 2 is locked." onStart={vi.fn()} />);
    expect(document.activeElement).toBe(startButton());
  });

  it('cannot clock out while a day is starting', async () => {
    await renderOffice({ starting: true, onClockOut: vi.fn() });
    expect((screen.getByRole('button', { name: 'Clock out' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('announces a start error', async () => {
    await renderOffice({ error: 'Day 2 is locked.' });
    expect(screen.getByRole('alert').textContent).toBe('Day 2 is locked.');
  });

  it('moves focus to the start button on mount, and gives it back on unmount', async () => {
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();

    const { unmount } = await renderOffice();
    expect(document.activeElement).toBe(startButton());

    unmount();
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it('shows accuracy per red flag, flags the weakest topic and the coach names it', async () => {
    progressMock.mockResolvedValue(
      makeProgress({
        topics: [
          { topic: 'sender', correct: 9, decided: 10 },
          { topic: 'links', correct: 2, decided: 4 },
          { topic: 'pressure', correct: 0, decided: 0 },
          { topic: 'login_page', correct: 0, decided: 0 },
          { topic: 'attachments', correct: 0, decided: 0 },
        ],
        weakestTopic: 'links',
      }),
    );
    await renderOffice();

    expect(screen.getByRole('meter', { name: 'Suspicious sender accuracy' }).getAttribute('aria-valuenow')).toBe('90');
    const links = screen.getByRole('meter', { name: 'Lookalike links accuracy' });
    expect(links.getAttribute('aria-valuetext')).toBe('50%, 2 of 4 right');
    expect(links.closest('li')?.textContent).toContain('WEAKEST');
    expect(screen.getByRole('meter', { name: 'Attachments accuracy' }).closest('li')?.textContent).toContain('not yet');
    expect(coach().textContent).toContain('LOOKALIKE LINKS');
  });

  it('praises the player only when every topic played has been judged and none is weak', async () => {
    progressMock.mockResolvedValue(makeProgress({ topics: [{ topic: 'sender', correct: 9, decided: 10 }] }));
    await renderOffice();

    expect(screen.queryByText('WEAKEST')).toBeNull();
    expect(coach().textContent).toContain('sharp work');
    cleanup();

    // Sender is fine, but two misses on pressure are too few to judge: no praise yet.
    progressMock.mockResolvedValue(
      makeProgress({
        topics: [
          { topic: 'sender', correct: 3, decided: 3 },
          { topic: 'pressure', correct: 0, decided: 2 },
        ],
      }),
    );
    await renderOffice();
    expect(coach().textContent).toContain('A few more emails');
  });

  it('asks for more play before naming a weak point, and welcomes a new player', async () => {
    progressMock.mockResolvedValue(makeProgress({ topics: [{ topic: 'links', correct: 0, decided: 2 }] }));
    await renderOffice();
    expect(coach().textContent).toContain('A few more emails');
    cleanup();

    progressMock.mockResolvedValue(makeProgress());
    await renderOffice();
    expect(coach().textContent).toContain('welcome aboard');
  });

  it('pins the leaderboard and highlights the player', async () => {
    await renderOffice();

    const board = screen.getByRole('region', { name: 'LEADERBOARD' });
    const rows = within(board).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual(['1Player 14,900', '2Ann Lee (YOU)4,800']);
  });

  it('says so when the leaderboard is empty or fails to load', async () => {
    boardMock.mockResolvedValue({ entries: [], you: null });
    await renderOffice();
    expect(screen.getByText('No one has cleared a day yet. Be the first!')).toBeTruthy();
    cleanup();

    boardMock.mockRejectedValue(new Error('down'));
    await renderOffice();
    expect(screen.getByText("Couldn't load the leaderboard")).toBeTruthy();
  });

  it('shows the staff chip and clocks out', async () => {
    const onClockOut = vi.fn();
    progressMock.mockResolvedValue(makeProgress({ unlockedDay: 3 }));
    await renderOffice({ playerName: 'Ann Lee', onClockOut });

    expect(screen.getByText('AL')).toBeTruthy();
    expect(screen.getByText('Cyber-safety Officer · Lvl 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clock out' }));
    expect(onClockOut).toHaveBeenCalledOnce();
  });

  it('opens the rulebook and closes it with Esc, giving focus back', async () => {
    await renderOffice();

    const open = screen.getByRole('button', { name: 'Rulebook' });
    open.focus();
    fireEvent.click(open);
    expect(screen.getByRole('dialog', { name: 'Rulebook' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close Rulebook' }));

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Rulebook' })).toBeNull();
    expect(document.activeElement).toBe(open);
  });

  it('opens the Achievements window from the office and closes it with Esc, giving focus back', async () => {
    await renderOffice();

    const open = screen.getByRole('button', { name: 'Achievements' });
    open.focus();
    fireEvent.click(open);
    expect(screen.getByRole('dialog', { name: 'Achievements' })).toBeTruthy();
    expect(achievementsMock).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close Achievements' }));

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Achievements' })).toBeNull();
    expect(document.activeElement).toBe(open);
  });
});

describe('boardRows', () => {
  const board = (size: number, yourRank?: number, you: Leaderboard['you'] = null): Leaderboard => ({
    entries: Array.from({ length: size }, (_, i) => entry(i + 1, i + 1 === yourRank)),
    you,
  });

  it('shows the top five when the player is among them or not ranked', () => {
    expect(boardRows(board(10, 3))).toEqual({ top: board(10, 3).entries.slice(0, 5), you: null });
    expect(boardRows(board(10)).top).toHaveLength(5);
  });

  it('shows the top four and the player when they rank lower', () => {
    const inTen = boardRows(board(10, 8));
    expect(inTen.top.map((row) => row.rank)).toEqual([1, 2, 3, 4]);
    expect(inTen.you?.rank).toBe(8);

    expect(boardRows(board(10, undefined, entry(14, true))).you?.rank).toBe(14);
  });
});

describe('how to play', () => {
  // makeProgress has no decided topics, so it is the "never played" player.
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  const card = () => screen.queryByRole('dialog', { name: /how to play/i });
  const start = (playerId: number | null = 7) =>
    render(<DayStartScreen playerId={playerId} starting={false} error={null} onStart={vi.fn()} />);
  const topics = (['sender', 'links', 'login_page', 'attachments', 'pressure'] as const).map((topic) => ({ topic, correct: 0, decided: 0 }));
  const noPlay = makeProgress({ unlockedDay: 1, topics });
  const played: Progress = { ...noPlay, topics: noPlay.topics.map((t, i) => (i === 0 ? { ...t, decided: 2, correct: 1 } : t)) };

  it('opens once for a player who has never decided an email', async () => {
    start();
    expect(card()).toBeNull(); // not before the progress reply
    await flush();
    expect(card()).not.toBeNull();
    // The office behind the card is inert.
    expect(screen.getByRole('dialog', { name: /this week/i, hidden: true }).firstElementChild?.hasAttribute('inert')).toBe(true);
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
    expect(startButton().disabled).toBe(false);
  });
});
