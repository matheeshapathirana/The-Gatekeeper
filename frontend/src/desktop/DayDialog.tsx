import { useCallback, useEffect, useRef, type ReactNode, type Ref } from 'react';
import { cn } from '@/lib/utils';

export interface DayDialogProps {
  labelledBy: string;
  className?: string;
  /** Classes merged onto the full-screen overlay, after its own (e.g. a higher z-index). */
  overlayClassName?: string;
  /** Takes the whole dialog out of the tab order and the accessibility tree while another sits on top. */
  inert?: boolean;
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}

/**
 * The full-screen frame of the start and end screens: the office wall with one paper card on it.
 * It is modal: focus starts on the card (the screen then moves it to its first button, if it can)
 * and goes back to where it was when it closes.
 */
export function DayDialog({ labelledBy, className, overlayClassName, inert, ref, children }: DayDialogProps) {
  const card = useRef<HTMLDivElement | null>(null);

  const setCard = useCallback(
    (node: HTMLDivElement | null) => {
      card.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  useEffect(() => {
    // This effect runs before the screen's own (a child's effects run first), so focus is still outside.
    const previous = document.activeElement;
    card.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      inert={inert}
      className={cn('fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-wall p-4', overlayClassName)}
      style={{
        backgroundImage:
          'repeating-linear-gradient(to right, var(--wall-stripe) 0px, var(--wall-stripe) 60px, transparent 60px, transparent 130px)',
      }}
    >
      {/* The desk the card rests on, matching the office. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 h-[150px] border-t-3 border-ink bg-desk" />
      <div
        ref={setCard}
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[calc(var(--app-h)-2rem)] w-full flex-col gap-[22px] overflow-y-auto rounded-[24px] border-3 border-ink bg-paper px-6 py-9 shadow-[10px_10px_0_0_var(--ink)] outline-none sm:px-11 sm:py-10',
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
