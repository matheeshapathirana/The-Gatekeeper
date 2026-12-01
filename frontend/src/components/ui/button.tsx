// Based on Neobrutalism Components (MIT License, https://www.neobrutalism.dev), restyled for this project.
import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

// Neobrutalism Components' button, restyled to the Figma frames: chunky outline, hard shadow
// that collapses when the button is pressed or hovered.
const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-base border-3 border-border font-display uppercase transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'bg-main text-main-foreground shadow-shadow hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none',
        neutral:
          'bg-secondary-background text-foreground shadow-shadow hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none',
        mint:
          'bg-mint text-ink shadow-shadow hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none',
        alarm:
          'bg-alarm text-ink shadow-shadow hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none',
      },
      size: {
        // The Register frame's button is 4px shorter: pass className="h-[60px]" there.
        default: 'h-16 w-full px-6 text-[26px]',
        sm: 'h-11 px-5 text-lg',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

function Button({
  className,
  variant,
  size,
  ...props
}: Omit<ComponentProps<typeof ButtonPrimitive>, 'className'> &
  VariantProps<typeof buttonVariants> & { className?: string }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
