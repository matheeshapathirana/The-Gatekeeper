import { useCallback, useState, type ReactNode } from 'react';
import type { ShareCard } from './drawCard';
import { ShareDialog } from './ShareDialog';
import { shareCard } from './shareCard';

/**
 * Shares a card through the OS share sheet, or opens the fallback dialog when that is not possible.
 * Render `dialog` once in the component that calls `share`.
 */
export function useShare(): { share(card: ShareCard): Promise<void>; busy: boolean; dialog: ReactNode } {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<{ card: ShareCard; blob: Blob } | null>(null);

  const share = useCallback(async (card: ShareCard) => {
    setBusy(true);
    try {
      const { outcome, blob } = await shareCard(card);
      if (outcome === 'fallback') setOpen({ card, blob });
    } catch {
      // The card could not be drawn (no canvas, fonts failed): nothing to share, and play goes on.
    } finally {
      setBusy(false);
    }
  }, []);

  const close = useCallback(() => setOpen(null), []);

  return {
    share,
    busy,
    dialog: open ? <ShareDialog card={open.card} blob={open.blob} onClose={close} /> : null,
  };
}
