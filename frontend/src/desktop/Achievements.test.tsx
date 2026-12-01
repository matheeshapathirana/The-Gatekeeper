// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Achievement, AchievementsResponse } from '@/api/game';
import { Achievements } from './Achievements';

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

const locked = (id: Achievement['id'], title: string, description: string): Achievement => ({
  id,
  title,
  description,
  earned: false,
  days: [],
  earnedAt: null,
  firstAttemptId: null,
});

const firstShift: Achievement = {
  id: 'first_shift',
  title: 'First Shift',
  description: 'Pass Day 1.',
  earned: true,
  days: [1],
  earnedAt: '2026-11-16T10:00:00.000Z',
  firstAttemptId: 'a0',
};
const zeroBreach: Achievement = {
  id: 'zero_breach',
  title: 'Zero Breach',
  description: 'Pass a day with the Breach meter at 0%.',
  earned: true,
  days: [1, 3],
  earnedAt: '2026-11-17T10:00:00.000Z',
  firstAttemptId: 'a1',
};

const response = (overrides: Partial<AchievementsResponse> = {}): AchievementsResponse => ({
  achievements: [
    firstShift,
    zeroBreach,
    locked('perfect_shift', 'Perfect Shift', 'Pass a day with every email decided correctly.'),
    locked('ransomware_survivor', 'Ransomware Survivor', 'Solve a ransomware lock and still pass the day.'),
    locked('gatekeeper', 'Gatekeeper', 'Pass all five days.'),
    locked('untouchable', 'Untouchable', 'Earn Zero Breach on all five days.'),
  ],
  rank: 4,
  leaderboardScore: 12340,
  displayName: 'Ann Lee',
  ...overrides,
});

describe('Achievements', () => {
  it('shows Loading… then how many are unlocked', async () => {
    fetchMock.mockResolvedValue(json(response()));
    render(<Achievements onClose={() => {}} />);

    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(await screen.findByText('2 of 6 unlocked')).toBeTruthy();
    expect(screen.queryByText('Loading…')).toBeNull();
  });

  it('lists an unlocked row with its title, day chips and a Share button', async () => {
    fetchMock.mockResolvedValue(json(response()));
    render(<Achievements onClose={() => {}} />);

    const row = (await screen.findByText('Zero Breach')).closest('li')!;
    expect(row.getAttribute('data-locked')).toBe('false');
    expect(within(row).getByText('Day 1')).toBeTruthy();
    expect(within(row).getByText('Day 3')).toBeTruthy();
    expect(within(row).getByRole('button', { name: /share zero breach/i })).toBeTruthy();
  });

  it('shows how to earn a locked row, without a Share button', async () => {
    fetchMock.mockResolvedValue(json(response()));
    render(<Achievements onClose={() => {}} />);

    const row = (await screen.findByText('Gatekeeper')).closest('li')!;
    expect(row.getAttribute('data-locked')).toBe('true');
    expect(within(row).getByText('Pass all five days.')).toBeTruthy();
    expect(within(row).queryByRole('button')).toBeNull();
  });

  it('shares the achievement card with the viewer’s rank, score and name', async () => {
    fetchMock.mockResolvedValue(json(response()));
    render(<Achievements onClose={() => {}} />);

    fireEvent.click(await screen.findByRole('button', { name: /share zero breach/i }));

    expect(share).toHaveBeenCalledWith({
      kind: 'achievement',
      achievement: zeroBreach,
      rank: 4,
      score: 12340,
      displayName: 'Ann Lee',
    });
  });

  it('shows the error and Retry refetches', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { code: 'X', message: 'Boom.' } }, 500));
    render(<Achievements onClose={() => {}} />);

    expect(await screen.findByText('Boom.')).toBeTruthy();

    fetchMock.mockResolvedValueOnce(json(response()));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('2 of 6 unlocked')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('closes from the window button', async () => {
    fetchMock.mockResolvedValue(json(response()));
    const onClose = vi.fn();
    render(<Achievements onClose={onClose} />);
    await screen.findByText('2 of 6 unlocked');

    fireEvent.click(screen.getByRole('button', { name: 'Close Achievements' }));

    expect(onClose).toHaveBeenCalled();
  });
});
