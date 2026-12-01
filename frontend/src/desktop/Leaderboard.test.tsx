// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Leaderboard as Board } from '@/api/game';
import { gameBus } from '@/events/gameBus';
import type { LeaderboardEntry } from '@/events/types';
import { Leaderboard } from './Leaderboard';

const share = vi.fn();
vi.mock('@/share/useShare', () => ({
  useShare: () => ({ share, busy: false, dialog: null }),
}));

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  share.mockReset();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const entry = (rank: number, displayName: string, score: number, you = false): LeaderboardEntry => ({
  rank,
  displayName,
  score,
  you,
});
const board = (entries: LeaderboardEntry[], you: LeaderboardEntry | null = null): Board => ({ entries, you });

const rowNames = () =>
  [...screen.getByRole('table').querySelectorAll('tbody tr')].map((row) => row.textContent);

describe('Leaderboard', () => {
  it('shows Loading… then the top 10', async () => {
    fetchMock.mockResolvedValue(json(board([entry(1, 'Bea', 900), entry(2, 'Cal', 700)])));

    render(<Leaderboard onClose={() => {}} />);

    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(await screen.findByText('Bea')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Rank' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Player' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Score' })).toBeTruthy();
    expect(rowNames()).toEqual(['1Bea900', '2Cal700']);
  });

  it('highlights your row with (you)', async () => {
    fetchMock.mockResolvedValue(json(board([entry(1, 'Bea', 900), entry(2, 'Ann Lee', 400, true)])));

    render(<Leaderboard onClose={() => {}} />);

    const mine = (await screen.findByText('(you)')).closest('tr')!;
    expect(mine.textContent).toContain('Ann Lee');
    expect(mine.getAttribute('aria-current')).toBe('true');
  });

  it('shows your rank under the table when you are outside the top 10', async () => {
    fetchMock.mockResolvedValue(json(board([entry(1, 'Bea', 900)], entry(14, 'Ann Lee', 50, true))));

    render(<Leaderboard onClose={() => {}} />);

    await screen.findByText('Bea');
    const footer = screen.getByRole('table').querySelector('tfoot')!;
    expect(footer.textContent).toContain('14');
    expect(footer.textContent).toContain('Ann Lee');
    expect(footer.textContent).toContain('(you)');
  });

  it('shows "No one has passed a day yet." for an empty list', async () => {
    fetchMock.mockResolvedValue(json(board([])));

    render(<Leaderboard onClose={() => {}} />);

    expect(await screen.findByText('No one has passed a day yet.')).toBeTruthy();
  });

  it('shows the error and retries', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is not reachable.' } }, 503))
      .mockResolvedValueOnce(json(board([entry(1, 'Bea', 900)])));

    render(<Leaderboard onClose={() => {}} />);

    expect(await screen.findByText('The database is not reachable.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Bea')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('replaces the entries on leaderboardUpdated', async () => {
    fetchMock.mockResolvedValue(json(board([entry(1, 'Bea', 900)])));
    render(<Leaderboard onClose={() => {}} />);
    await screen.findByText('Bea');

    act(() => gameBus.emit('leaderboardUpdated', { entries: [entry(1, 'Dee', 1200), entry(2, 'Bea', 900)] }));

    expect(rowNames()).toEqual(['1Dee1,200', '2Bea900']);
  });

  it('keeps a live update that arrives before the first fetch resolves', async () => {
    let resolve!: (res: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (resolve = r)));
    render(<Leaderboard onClose={() => {}} />);

    act(() => gameBus.emit('leaderboardUpdated', { entries: [entry(1, 'Dee', 1200)] }));
    await act(async () => resolve(json(board([entry(1, 'Bea', 900)], entry(14, 'Ann Lee', 50, true)))));

    expect(rowNames()).toEqual(['1Dee1,200']);
    expect(screen.getByRole('table').querySelector('tfoot')!.textContent).toContain('Ann Lee');
  });

  it('fetches your row again when an update pushes you out of the top 10', async () => {
    fetchMock
      .mockResolvedValueOnce(json(board([entry(1, 'Bea', 900), entry(2, 'Ann Lee', 400, true)])))
      .mockResolvedValueOnce(json(board([entry(1, 'Dee', 1200), entry(2, 'Bea', 900)], entry(11, 'Ann Lee', 400, true))));
    render(<Leaderboard onClose={() => {}} />);
    await screen.findByText('(you)');

    act(() => gameBus.emit('leaderboardUpdated', { entries: [entry(1, 'Dee', 1200), entry(2, 'Bea', 900)] }));

    await vi.waitFor(() => expect(screen.getByRole('table').querySelector('tfoot')?.textContent).toContain('11'));
    expect(rowNames()).toEqual(['1Dee1,200', '2Bea900']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not fetch again on updates that do not move you out', async () => {
    fetchMock.mockResolvedValue(json(board([entry(1, 'Bea', 900)], entry(14, 'Ann Lee', 50, true))));
    render(<Leaderboard onClose={() => {}} />);
    await screen.findByText('Bea');

    act(() => gameBus.emit('leaderboardUpdated', { entries: [entry(1, 'Dee', 1200), entry(2, 'Bea', 900)] }));

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('Share my rank shares your rank card', async () => {
    fetchMock.mockResolvedValue(json(board([entry(1, 'Bea', 900), entry(2, 'Ann Lee', 400, true)])));
    render(<Leaderboard onClose={() => {}} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Share my rank' }));

    expect(share).toHaveBeenCalledWith({ kind: 'rank', rank: 2, score: 400, displayName: 'Ann Lee' });
  });

  it('Share my rank uses your row under the table when you rank below 10', async () => {
    fetchMock.mockResolvedValue(json(board([entry(1, 'Bea', 900)], entry(14, 'Ann Lee', 50, true))));
    render(<Leaderboard onClose={() => {}} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Share my rank' }));

    expect(share).toHaveBeenCalledWith({ kind: 'rank', rank: 14, score: 50, displayName: 'Ann Lee' });
  });

  it('Share my rank is disabled when you have no rank', async () => {
    fetchMock.mockResolvedValue(json(board([entry(1, 'Bea', 900)])));
    render(<Leaderboard onClose={() => {}} />);
    await screen.findByText('Bea');

    const button = screen.getByRole('button', { name: 'Share my rank' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(share).not.toHaveBeenCalled();
  });

  it('Share my rank is shown, disabled, on an empty board', async () => {
    fetchMock.mockResolvedValue(json(board([])));
    render(<Leaderboard onClose={() => {}} />);
    await screen.findByText('No one has passed a day yet.');

    expect((screen.getByRole('button', { name: 'Share my rank' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('hides the row under the table once an update puts you in the top 10', async () => {
    fetchMock.mockResolvedValue(json(board([entry(1, 'Bea', 900)], entry(14, 'Ann Lee', 50, true))));
    render(<Leaderboard onClose={() => {}} />);
    await screen.findByText('Bea');

    act(() => gameBus.emit('leaderboardUpdated', { entries: [entry(1, 'Ann Lee', 2000, true), entry(2, 'Bea', 900)] }));

    expect(screen.getAllByText('(you)')).toHaveLength(1);
    expect(screen.getByRole('table').querySelector('tfoot')).toBeNull();
  });
});
