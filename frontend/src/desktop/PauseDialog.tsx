import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { DayDialog } from './DayDialog';

/** Shown while the day is paused. Resume and Esc both close it; Exit abandons the day. */
export function PauseDialog({ onResume, onExit }: { onResume: () => void; onExit: () => void }) {
  const headingId = useId();
  const resume = useRef<HTMLButtonElement>(null);
  const onResumeRef = useRef(onResume);
  onResumeRef.current = onResume;

  useEffect(() => {
    resume.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onResumeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <DayDialog labelledBy={headingId} overlayClassName="z-[55]" className="max-w-[460px] items-center text-center">
      <h2 id={headingId} className="font-display text-[44px] leading-none text-ink">
        PAUSED
      </h2>
      <p className="text-[18px] text-ink">The shift clock and incoming mail are on hold. Take a breath.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" variant="neutral" onClick={onExit}>
          Exit to office
        </Button>
        <Button ref={resume} type="button" onClick={onResume}>
          Resume
        </Button>
      </div>
    </DayDialog>
  );
}
