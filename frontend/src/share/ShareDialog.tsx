import { useEffect, useId, useMemo, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DayDialog } from '@/desktop/DayDialog';
import type { ShareCard } from './drawCard';
import { intentUrls, shareText } from './shareCard';

export interface ShareDialogProps {
  card: ShareCard;
  blob: Blob;
  onClose(): void;
}

const linkClass = cn(buttonVariants({ variant: 'neutral', size: 'sm' }), 'text-base');

/** The fallback when the OS share sheet is not available: the card, a download, and the networks' own share links. */
export function ShareDialog({ card, blob, onClose }: ShareDialogProps) {
  const titleId = useId();
  const [copied, setCopied] = useState(false);
  const text = shareText(card);
  const urls = intentUrls(text);
  const label = card.kind === 'rank' ? `Rank #${card.rank}` : card.achievement.title;

  // One object URL per blob, revoked when the dialog goes away.
  const imageUrl = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(imageUrl), [imageUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Esc closes only this dialog, not a panel it was opened from.
      e.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <DayDialog labelledBy={titleId} overlayClassName="z-[70]" className="max-w-[560px] items-center">
      <h2 id={titleId} className="font-display text-[32px] leading-none text-ink">
        Share your card
      </h2>
      <img
        src={imageUrl}
        alt={`Share card: ${label}`}
        className="w-full max-w-[320px] rounded-[14px] border-3 border-ink shadow-[5px_5px_0_0_var(--ink)]"
      />
      <div className="flex flex-wrap justify-center gap-3">
        <a href={imageUrl} download="gatekeeper.png" className={linkClass}>
          Download image
        </a>
        <Button size="sm" variant="neutral" onClick={copy}>
          Copy text
        </Button>
        <span aria-live="polite" className="self-center text-[14px] font-bold text-mint-ink">
          {copied ? 'Copied!' : ''}
        </span>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {(
          [
            ['X', urls.x],
            ['LinkedIn', urls.linkedin],
            ['Facebook', urls.facebook],
          ] as const
        ).map(([name, href]) => (
          <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Share on ${name}`} className={linkClass}>
            {name}
          </a>
        ))}
      </div>
      <p className="text-[14px] font-bold text-muted">Attach the downloaded image to your post.</p>
      <Button size="sm" onClick={onClose}>
        Close
      </Button>
    </DayDialog>
  );
}
