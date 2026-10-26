import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface AppWindowProps {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  className?: string;
}

/** A titled window on the desktop. Apps (Inbox, Browser, Rulebook) render inside one. */
export function AppWindow({ title, children, onClose, className }: AppWindowProps) {
  return (
    <section
      aria-label={title}
      className={cn(
        'flex min-h-0 flex-col overflow-hidden rounded-[18px] border-4 border-ink bg-paper shadow-card',
        className,
      )}
    >
      <div className="flex items-center gap-2 border-b-4 border-ink bg-sun px-4 py-2.5">
        <span className="font-mono text-[14px] font-bold text-ink">{title}</span>
        {onClose && (
          <button
            type="button"
            aria-label={`Close ${title}`}
            onClick={onClose}
            className="ml-auto size-[22px] rounded-full border-2 border-ink bg-alarm text-[12px] font-extrabold leading-none text-ink"
          >
            ×
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4">{children}</div>
    </section>
  );
}
