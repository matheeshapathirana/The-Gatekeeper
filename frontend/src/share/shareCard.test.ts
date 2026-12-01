// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Achievement } from '@/api/game';
import { GAME_URL, type ShareCard } from './drawCard';
import { intentUrls, shareCard, shareText } from './shareCard';

vi.mock('./drawCard', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./drawCard')>()),
  renderShareCard: vi.fn(async () => new Blob(['png'], { type: 'image/png' })),
}));

const zeroBreach: Achievement = {
  id: 'zero_breach',
  title: 'Zero Breach',
  description: 'Pass a day with the Breach meter at 0%.',
  earned: true,
  days: [1, 3],
  earnedAt: '2026-11-16T10:00:00.000Z',
  firstAttemptId: 'a1',
};

const achievementCard: ShareCard = {
  kind: 'achievement',
  achievement: zeroBreach,
  rank: 4,
  score: 12340,
  displayName: 'Ann Lee',
};
const rankCard: ShareCard = { kind: 'rank', rank: 4, score: 12340, displayName: 'Ann Lee' };

function stubNavigator(share?: ReturnType<typeof vi.fn>, canShare: ReturnType<typeof vi.fn> | undefined = vi.fn(() => true)) {
  vi.stubGlobal('navigator', { ...(share && { share }), ...(share && canShare && { canShare }) });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('shareText', () => {
  it('celebrates the latest cleared day for zero_breach', () => {
    expect(shareText(achievementCard)).toBe(
      `I cleared Day 3 of The Gatekeeper without a single breach 🛡 Can you? ${GAME_URL}`,
    );
  });

  it('names any other achievement', () => {
    const card: ShareCard = {
      ...achievementCard,
      achievement: { ...zeroBreach, id: 'gatekeeper', title: 'Gatekeeper', days: [] },
    };
    expect(shareText(card)).toBe(`I unlocked "Gatekeeper" in The Gatekeeper 🏆 Can you? ${GAME_URL}`);
  });

  it('states the rank and the formatted score', () => {
    const text = shareText(rankCard);
    expect(text).toContain('#4');
    expect(text).toContain('12,340');
    expect(text).toContain(GAME_URL);
  });
});

describe('intentUrls', () => {
  it('builds the three share-intent links from encoded text', () => {
    const text = 'I won & "quoted" 🛡';
    const urls = intentUrls(text);
    expect(urls.x).toBe(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`);
    expect(urls.linkedin).toBe(`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`);
    expect(urls.facebook).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(GAME_URL)}`);
  });
});

describe('shareCard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uses navigator.share with the PNG when files can be shared', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubNavigator(share);

    const { outcome, blob } = await shareCard(achievementCard);

    expect(outcome).toBe('shared');
    expect(blob.type).toBe('image/png');
    expect(share).toHaveBeenCalledTimes(1);
    const arg = share.mock.calls[0]![0] as { files: File[]; text: string };
    expect(arg.files).toHaveLength(1);
    expect(arg.files[0]!.name).toBe('gatekeeper-zero_breach.png');
    expect(arg.text).toContain(GAME_URL);
  });

  it('names the rank card file gatekeeper-rank.png', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubNavigator(share);

    await shareCard(rankCard);

    expect((share.mock.calls[0]![0] as { files: File[] }).files[0]!.name).toBe('gatekeeper-rank.png');
  });

  it('cancelling the share sheet is not an error', async () => {
    stubNavigator(vi.fn().mockRejectedValue(new DOMException('x', 'AbortError')));

    await expect(shareCard(achievementCard)).resolves.toMatchObject({ outcome: 'cancelled' });
  });

  it('falls back when the share sheet fails for another reason', async () => {
    stubNavigator(vi.fn().mockRejectedValue(new DOMException('x', 'NotAllowedError')));

    await expect(shareCard(achievementCard)).resolves.toMatchObject({ outcome: 'fallback' });
  });

  it('falls back when files cannot be shared', async () => {
    stubNavigator(vi.fn(), vi.fn(() => false));

    await expect(shareCard(achievementCard)).resolves.toMatchObject({ outcome: 'fallback' });
  });

  it('falls back when navigator.share does not exist', async () => {
    stubNavigator();

    await expect(shareCard(achievementCard)).resolves.toMatchObject({ outcome: 'fallback' });
  });
});
