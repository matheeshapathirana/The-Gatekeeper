import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { DayDialog } from './DayDialog';

export const HOW_TO_PLAY_STEPS: { title: string; body: string }[] = [
  {
    title: 'Your job',
    body: "You're the new cyber-safety officer at Ravenmoor. Emails arrive on a timer, and you decide each one before the day ends. Every mistake fills the Breach meter. At 100% Ravenmoor is breached.",
  },
  {
    title: 'Check the sender',
    body: "The real address sits beside the sender's name, with the domain in bold. Watch for lookalike domains: one swapped letter is enough to fool you.",
  },
  {
    title: 'Hover before you click',
    body: "Hover a link to see where it really goes in the bar at the bottom. Links open in the in-game Browser, so clicking is safe. Look first, then decide.",
  },
  {
    title: 'Use the Rulebook',
    body: "The Rulebook lists Ravenmoor's official domains and contacts. If a sender or link isn't on the list, be suspicious.",
  },
  {
    title: 'Make the call',
    body: 'Safe lets an email through. Report Phishing stops it. Right answers score, and faster answers score more. A false alarm costs points, and trusting a phishing email fills the Breach meter. Keys: J and K move, S is Safe, R is Report.',
  },
];

/** A five-step card that explains the game. Skip, Got it and Esc all close it. */
export function HowToPlay({ onClose }: { onClose: () => void }) {
  const headingId = useId();
  const [index, setIndex] = useState(0);
  const primary = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const last = HOW_TO_PLAY_STEPS.length - 1;
  const step = HOW_TO_PLAY_STEPS[index];

  useEffect(() => {
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <DayDialog labelledBy={headingId} overlayClassName="z-[55]" className="max-w-[560px]">
      <div className="flex flex-col gap-1.5">
        <h2 id={headingId} className="font-display text-[44px] leading-none text-ink">
          HOW TO PLAY
        </h2>
        <p className="text-[14px] font-extrabold tracking-[0.08em] text-muted">Step {index + 1} of 5</p>
      </div>

      <div className="flex min-h-[150px] flex-col gap-2">
        <h3 className="font-display text-[28px] leading-tight text-ink">{step.title}</h3>
        <p className="text-[18px] text-ink">{step.body}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="neutral" size="sm" onClick={onClose}>
          Skip
        </Button>
        <div className="flex gap-3">
          <Button type="button" variant="neutral" size="sm" disabled={index === 0} onClick={() => setIndex((i) => Math.max(0, i - 1))}>
            Back
          </Button>
          {index < last ? (
            <Button ref={primary} type="button" size="sm" onClick={() => setIndex((i) => Math.min(last, i + 1))}>
              Next
            </Button>
          ) : (
            <Button ref={primary} type="button" size="sm" onClick={onClose}>
              Got it
            </Button>
          )}
        </div>
      </div>
    </DayDialog>
  );
}
