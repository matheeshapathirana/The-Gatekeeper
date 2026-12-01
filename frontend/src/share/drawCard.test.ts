// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Achievement } from '@/api/game';
import { cardHeadline, drawShareCard, renderShareCard, type ShareCard } from './drawCard';

const zeroBreach = (overrides: Partial<Achievement> = {}): Achievement => ({
  id: 'zero_breach',
  title: 'Zero Breach',
  description: 'Pass a day with the Breach meter at 0%.',
  earned: true,
  days: [3],
  earnedAt: '2026-11-16T10:00:00.000Z',
  firstAttemptId: 'a1',
  ...overrides,
});

const achievementCard = (overrides: Partial<Achievement> = {}): ShareCard => ({
  kind: 'achievement',
  achievement: zeroBreach(overrides),
  rank: 4,
  score: 12340,
  displayName: 'Ann Lee',
});

function mockContext() {
  const ctx = {
    fillText: vi.fn(),
    measureText: vi.fn(() => ({ width: 100 })),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
  };
  return ctx as typeof ctx & CanvasRenderingContext2D;
}

const drawnText = (ctx: ReturnType<typeof mockContext>) => ctx.fillText.mock.calls.map(([text]) => String(text));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('cardHeadline', () => {
  it('names a day-specific achievement with its day', () => {
    const { title, subtitle } = cardHeadline(achievementCard());
    expect(title).toBe('ZERO BREACH');
    expect(subtitle).toContain('Day 3');
  });

  it('uses the description without a trailing period for an all-days achievement', () => {
    const card = achievementCard({
      id: 'gatekeeper',
      title: 'Gatekeeper',
      description: 'Pass all five days.',
      days: [],
    });
    expect(cardHeadline(card)).toEqual({ title: 'GATEKEEPER', subtitle: 'Pass all five days' });
  });

  it('formats the rank card', () => {
    expect(cardHeadline({ kind: 'rank', rank: 4, score: 12340, displayName: 'Ann Lee' })).toEqual({
      title: 'RANK #4',
      subtitle: '12,340 points',
    });
  });
});

describe('drawShareCard', () => {
  it('draws title, name, stats and URL', () => {
    const ctx = mockContext();
    drawShareCard(ctx, achievementCard());

    const text = drawnText(ctx);
    expect(text).toContain('ZERO BREACH');
    expect(text).toContain('Ann Lee');
    expect(text.some((t) => t.includes('Rank #4') && t.includes('12,340'))).toBe(true);
    expect(text).toContain('gatekeeper.matheeshapathirana.dev');
  });

  it('never draws an email address', () => {
    const ctx = mockContext();
    drawShareCard(ctx, achievementCard());
    drawShareCard(ctx, { kind: 'rank', rank: 2, score: 400, displayName: 'Ann Lee' });

    expect(drawnText(ctx).some((t) => t.includes('@'))).toBe(false);
  });

  it('omits the rank from the stats strip when the player has none', () => {
    const ctx = mockContext();
    drawShareCard(ctx, { ...achievementCard(), rank: null, score: 0 } as ShareCard);

    expect(drawnText(ctx).some((t) => t.includes('Rank'))).toBe(false);
  });
});

describe('renderShareCard', () => {
  it('waits for the three fonts before drawing', async () => {
    const order: string[] = [];
    const ctx = mockContext();
    ctx.fillText.mockImplementation(() => void order.push('draw'));
    const load = vi.fn(async (font: string) => {
      order.push(`load:${font}`);
      return [];
    });
    vi.stubGlobal('document', Object.assign(document, { fonts: { load } }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => cb(new Blob(['png'], { type: 'image/png' })));

    const blob = await renderShareCard(achievementCard());

    expect(blob.type).toBe('image/png');
    const loads = load.mock.calls.map(([font]) => font);
    expect(loads.some((f) => f.includes('Lilita One'))).toBe(true);
    expect(loads.some((f) => f.includes('Nunito'))).toBe(true);
    expect(loads.some((f) => f.includes('Space Mono'))).toBe(true);
    expect(order.indexOf('draw')).toBeGreaterThan(order.findLastIndex((e) => e.startsWith('load:')));
  });
});
