import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Write the title in sentence case: `uppercase` capitalises it on screen while screen readers
// still read ordinary words. "md" is the smaller title the Register frame uses.
export function AuthHeading({
  title,
  subtitle,
  size = 'lg',
}: {
  title: string;
  subtitle: ReactNode;
  size?: 'lg' | 'md';
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <h1
        className={cn(
          'font-display uppercase leading-none text-ink',
          size === 'lg' ? 'text-[34px] sm:text-[44px]' : 'text-[32px] sm:text-[40px]',
        )}
      >
        {title}
      </h1>
      <p className="text-lg text-muted">{subtitle}</p>
    </div>
  );
}
