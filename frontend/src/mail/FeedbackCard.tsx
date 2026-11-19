import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/button';
import type { Verdict, VerdictResult } from '@/events/types';
import { cn } from '@/lib/utils';
import { feedbackCopy, feedbackPills } from './feedbackCopy';

export interface FeedbackCardProps {
  verdict: Verdict;
  result: VerdictResult;
  onNext: () => void;
}

/** The result of one decision, over a dimmed desk. The HUD stays above the dim. */
export function FeedbackCard({ verdict, result, onNext }: FeedbackCardProps) {
  const headingId = useId();
  const next = useRef<HTMLButtonElement>(null);
  const { heading, sentence, tone, phishing } = feedbackCopy(verdict, result.correct);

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
        <div className="flex max-h-[calc(var(--app-h)-2rem)] w-full max-w-[720px] flex-col overflow-y-auto rounded-[20px] border-4 border-ink bg-paper shadow-[10px_10px_0_0_var(--ink)]">
          <div
            className={cn(
              'flex flex-wrap items-start justify-between gap-4 border-b-4 border-ink px-8 py-7',
              tone === 'good' ? 'bg-mint' : 'bg-alarm',
            )}
          >
            <div className="flex min-w-0 flex-col gap-2">
              <h2 id={headingId} className="font-display text-[56px] leading-none text-ink">
                {heading}
              </h2>
              <p className="text-[18px] font-bold text-ink">{sentence}</p>
            </div>
            <ul aria-label="Result" className="flex flex-col items-end gap-2">
              {feedbackPills(result).map((pill) => (
                <li
                  key={pill}
                  className="rounded-full border-[2.5px] border-ink bg-white px-3.5 py-1 font-display text-[16px] leading-tight text-ink"
                >
                  {pill}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-6 px-8 py-7">
            {result.explanation && (
              <section className="rounded-lg border-l-[6px] border-royal bg-[#e8ecff] px-6 py-4">
                <h3 className="mb-1.5 font-display text-[14px] tracking-[0.05em] text-royal">
                  {phishing ? "WHY IT'S PHISHING" : "WHY IT'S GENUINE"}
                </h3>
                <p className="text-[16px] text-ink">{result.explanation}</p>
              </section>
            )}

            <Button ref={next} onClick={onNext} className="h-auto w-auto gap-3 self-end rounded-[14px] border-[3.5px] py-3 pl-6 pr-4 text-[26px] leading-none">
              NEXT EMAIL
              <span
                aria-hidden="true"
                className="rounded-[6px] border-2 border-ink bg-white px-2 py-1 font-mono text-[13px] font-bold leading-none shadow-[2px_2px_0_0_var(--ink)]"
              >
                Esc
              </span>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
