// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Achievement } from '@/api/game';
import { GAME_URL, type ShareCard } from './drawCard';
import { ShareDialog } from './ShareDialog';
import { intentUrls, shareText } from './shareCard';

const achievement: Achievement = {
  id: 'zero_breach',
  title: 'Zero Breach',
  description: 'Pass a day with the Breach meter at 0%.',
  earned: true,
  days: [3],
  earnedAt: '2026-11-16T10:00:00.000Z',
  firstAttemptId: 'a1',
};
const card: ShareCard = { kind: 'achievement', achievement, rank: 4, score: 12340, displayName: 'Ann Lee' };
const blob = new Blob(['png'], { type: 'image/png' });

let revokeObjectURL: ReturnType<typeof vi.fn>;

beforeEach(() => {
  revokeObjectURL = vi.fn();
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:card-1'), revokeObjectURL }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ShareDialog', () => {
  it('previews the card image', () => {
    render(<ShareDialog card={card} blob={blob} onClose={() => {}} />);

    expect(screen.getByRole('img', { name: /zero breach/i }).getAttribute('src')).toBe('blob:card-1');
  });

  it('offers the image as a download', () => {
    render(<ShareDialog card={card} blob={blob} onClose={() => {}} />);

    const link = screen.getByRole('link', { name: /download image/i });
    expect(link.getAttribute('href')).toBe('blob:card-1');
    expect(link.getAttribute('download')).toBe('gatekeeper.png');
  });

  it('copies the share text', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<ShareDialog card={card} blob={blob} onClose={() => {}} />);

    fireEvent.click(screen.getByRole('button', { name: /copy text/i }));

    expect(writeText).toHaveBeenCalledWith(shareText(card));
    expect(await screen.findByText('Copied!')).toBeTruthy();
  });

  it('links to X, LinkedIn and Facebook in a new tab', () => {
    render(<ShareDialog card={card} blob={blob} onClose={() => {}} />);
    const urls = intentUrls(shareText(card));

    for (const [name, href] of [
      ['X', urls.x],
      ['LinkedIn', urls.linkedin],
      ['Facebook', urls.facebook],
    ] as const) {
      const link = screen.getByRole('link', { name: `Share on ${name}` });
      expect(link.getAttribute('href')).toBe(href);
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
    expect(urls.facebook).toContain(encodeURIComponent(GAME_URL));
  });

  it('tells the player to attach the downloaded image', () => {
    render(<ShareDialog card={card} blob={blob} onClose={() => {}} />);

    expect(screen.getByText('Attach the downloaded image to your post.')).toBeTruthy();
  });

  it('closes on Escape and on the Close button', () => {
    const onClose = vi.fn();
    render(<ShareDialog card={card} blob={blob} onClose={onClose} />);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('revokes the object URL on unmount', () => {
    const { unmount } = render(<ShareDialog card={card} blob={blob} onClose={() => {}} />);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    unmount();

    expect(revokeObjectURL).toHaveBeenCalledWith('blob:card-1');
  });
});
