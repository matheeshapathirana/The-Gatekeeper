// Based on Neobrutalism Components (MIT License, https://www.neobrutalism.dev), restyled for this project.
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

function Label({ className, ...props }: ComponentProps<'label'>) {
  return (
    <label
      data-slot="label"
      className={cn('text-[15px] font-extrabold leading-tight text-foreground', className)}
      {...props}
    />
  );
}

export { Label };
