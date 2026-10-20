import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface TerminalWindowProps {
  title: string;
  children: ReactNode;
  className?: string;
  decorations?: ReactNode;
}

export function TerminalWindow({
  title,
  children,
  className,
  decorations,
}: TerminalWindowProps) {
  return (
    <div className={cn('relative w-full max-w-[540px]', className)}>
      {decorations}

      <div className="relative z-10 w-full overflow-hidden rounded-[18px] border-4 border-ink bg-paper shadow-[10px_10px_0px_0px_#1b1b2f]">
        {/* Title bar */}
        <div className="flex w-full items-center gap-[8px] border-b-4 border-ink bg-sun px-[18px] py-[12px]">
          {/* Traffic lights */}
          <div aria-hidden="true" className="size-[16px] rounded-full border-[1.5px] border-ink bg-alarm" />
          <div aria-hidden="true" className="size-[16px] rounded-full border-[1.5px] border-ink bg-sun" />
          <div aria-hidden="true" className="size-[16px] rounded-full border-[1.5px] border-ink bg-mint" />

          {/* Terminal Title */}
          <span className="ml-2 font-mono text-[13px] sm:text-[14px] font-bold tracking-wide text-ink">
            {title}
          </span>
        </div>

        {/* Terminal Body */}
        <div className="px-6 py-6 sm:px-[36px] sm:py-[28px]">
          {children}
        </div>
      </div>
    </div>
  );
}
