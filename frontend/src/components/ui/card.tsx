// Based on Neobrutalism Components (MIT License, https://www.neobrutalism.dev), restyled for this project.
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

// The cream paper card. Spacing follows the Login and Keycode frames; the Register frame is
// tighter, so it passes smaller gap and padding classes through className.
function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card"
      className={cn(
        'flex flex-col gap-[22px] rounded-3xl border-3 border-border bg-background px-6 pb-10 pt-11 text-foreground shadow-card sm:px-12',
        className,
      )}
      {...props}
    />
  );
}

export { Card };
