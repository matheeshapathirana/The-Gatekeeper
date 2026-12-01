// Based on Neobrutalism Components (MIT License, https://www.neobrutalism.dev), restyled for this project.
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

// The small blue pill above each heading ("STAFF TERMINAL").
const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-extrabold uppercase tracking-[0.08em]',
  {
    variants: {
      variant: {
        default: 'bg-royal text-white',
        neutral: 'border-3 border-border bg-secondary-background text-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

function Badge({
  className,
  variant,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
