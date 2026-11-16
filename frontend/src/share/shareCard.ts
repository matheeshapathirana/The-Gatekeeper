import { GAME_URL, renderShareCard, type ShareCard } from './drawCard';

export type ShareOutcome = 'shared' | 'cancelled' | 'fallback';

export function shareText(card: ShareCard): string {
  if (card.kind === 'rank') {
    const points = card.score.toLocaleString('en-GB');
    return `I'm ranked #${card.rank} on The Gatekeeper with ${points} points 🛡 Can you beat me? ${GAME_URL}`;
  }
  const { id, title, days } = card.achievement;
  if (id === 'zero_breach' && days.length > 0) {
    return `I cleared Day ${days.at(-1)} of The Gatekeeper without a single breach 🛡 Can you? ${GAME_URL}`;
  }
  return `I unlocked "${title}" in The Gatekeeper 🏆 Can you? ${GAME_URL}`;
}

export function intentUrls(text: string): { x: string; linkedin: string; facebook: string } {
  const encoded = encodeURIComponent(text);
  return {
    x: `https://twitter.com/intent/tweet?text=${encoded}`,
    linkedin: `https://www.linkedin.com/feed/?shareActive=true&text=${encoded}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(GAME_URL)}`,
  };
}

const fileName = (card: ShareCard) => `gatekeeper-${card.kind === 'rank' ? 'rank' : card.achievement.id}.png`;

/**
 * Renders the card and offers it to the OS share sheet. `fallback` means the caller should show the
 * share dialog instead; `cancelled` means the player closed the sheet, which is not an error.
 */
export async function shareCard(card: ShareCard): Promise<{ outcome: ShareOutcome; blob: Blob }> {
  const blob = await renderShareCard(card);
  const file = new File([blob], fileName(card), { type: 'image/png' });

  if (typeof navigator.share !== 'function' || !navigator.canShare?.({ files: [file] })) {
    return { outcome: 'fallback', blob };
  }

  try {
    await navigator.share({ files: [file], title: 'The Gatekeeper', text: shareText(card) });
    return { outcome: 'shared', blob };
  } catch (e) {
    // Compared by name: a DOMException is not always an `Error` instance across realms.
    const cancelled = (e as { name?: string } | null)?.name === 'AbortError';
    return { outcome: cancelled ? 'cancelled' : 'fallback', blob };
  }
}
