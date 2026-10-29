import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/button';
import type { Verdict, VerdictResult } from '@/events/types';
import { cn } from '@/lib/utils';
import { feedbackCopy, feedbackTag } from './feedbackCopy';

export interface FeedbackCardProps {
  verdict: Verdict;
  result: VerdictResult;
  onNext: () => void;
}

/** The result of one decision, over a dimmed desk. The HUD stays above the dim. */
export function FeedbackCard({ verdict, result, onNext }: FeedbackCardProps) {
  const headingId = useId();
  const next = useRef<HTMLButtonElement>(null);
  const { heading, sentence, tone } = feedbackCopy(verdict, result.correct);

  useEffect(() => {
    const previous = document.activeElement;
    next.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-ink/72" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-[600px] flex-col gap-[22px] overflow-y-auto rounded-[24px] border-3 border-ink bg-paper px-11 py-10 shadow-[10px_10px_0_0_var(--ink)]">
          <span
            className={cn(
              'flex w-fit items-center gap-2 rounded-full border-2 border-ink px-3.5 py-1.5 text-[14px] font-extrabold tracking-[0.06em] text-ink',
              tone === 'good' ? 'bg-mint' : 'bg-alarm',
            )}
          >
            <span aria-hidden="true">{tone === 'good' ? '✓' : '✕'}</span>
            {feedbackTag(verdict, result)}
          </span>

          <div className="flex flex-col gap-1.5">
            <h2 id={headingId} className="font-display text-[56px] leading-none text-ink">
              {heading}
            </h2>
            <p className="text-[18px] text-muted">{sentence}</p>
          </div>

          {result.redFlags.length > 0 && (
            <>
              <p className="text-[13px] font-extrabold tracking-[0.1em] text-muted">THE RED FLAGS</p>
              <ol className="flex flex-col gap-2.5">
                {result.redFlags.map((flag, index) => (
                  <li
                    key={index}
                    className="flex items-center gap-3.5 rounded-[12px] border-2 border-ink bg-white py-3 pl-3 pr-4 text-[16px] font-bold text-ink"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-[30px] shrink-0 items-center justify-center rounded-full border-2 border-ink bg-alarm font-display text-[16px]"
                    >
                      {index + 1}
                    </span>
                    {flag.text}
                  </li>
                ))}
              </ol>
            </>
          )}

          {result.explanation && <p className="text-[16px] text-ink">{result.explanation}</p>}

          <Button ref={next} onClick={onNext}>
            NEXT EMAIL
          </Button>
        </div>
      </div>
    </>
  );
}
