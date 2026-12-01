// Based on Neobrutalism Components (MIT License, https://www.neobrutalism.dev), restyled for this project.
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

// Emails and codes are shown in Space Mono, as in the Figma frames; pass mono={false} for body text.
function Input({
  className,
  mono = true,
  ...props
}: ComponentProps<'input'> & { mono?: boolean }) {
  return (
    <input
      data-slot="input"
      className={cn(
        'h-14 w-full rounded-[14px] border-3 border-border bg-secondary-background px-[18px] text-base text-foreground placeholder:text-muted/60 focus-visible:border-royal focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal/30 aria-invalid:border-alarm disabled:cursor-not-allowed disabled:opacity-50',
        mono ? 'font-mono' : 'font-body text-[17px]',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
