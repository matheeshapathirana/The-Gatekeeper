// Based on Neobrutalism Components (MIT License, https://www.neobrutalism.dev), restyled for this project.
import { OTPInput, OTPInputContext } from 'input-otp';
import { useContext, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

function InputOTP({
  className,
  containerClassName,
  ...props
}: ComponentProps<typeof OTPInput> & { containerClassName?: string }) {
  return (
    <OTPInput
      data-slot="input-otp"
      containerClassName={cn('flex w-full items-center has-disabled:opacity-50', containerClassName)}
      className={cn('disabled:cursor-not-allowed', className)}
      {...props}
    />
  );
}

function InputOTPGroup({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="input-otp-group"
      className={cn('flex w-full items-center justify-between gap-2', className)}
      {...props}
    />
  );
}

// One tile of the code. Tiles shrink on narrow screens so all six stay on one row.
function InputOTPSlot({
  index,
  className,
  ...props
}: ComponentProps<'div'> & { index: number }) {
  const { char, hasFakeCaret, isActive } = useContext(OTPInputContext).slots[index] ?? {};
  const isFilled = Boolean(char);

  return (
    <div
      data-slot="input-otp-slot"
      data-active={isActive}
      className={cn(
        'relative flex h-[64px] sm:h-[76px] w-[46px] sm:w-[62px] max-w-[62px] flex-1 items-center justify-center rounded-[14px] border-3 border-ink font-display text-[30px] sm:text-[40px] text-ink transition-all',
        isFilled
          ? 'bg-sun shadow-[4px_4px_0px_0px_#1b1b2f]'
          : isActive
            ? 'bg-white border-4 border-royal shadow-[4px_4px_0px_0px_#1b1b2f]'
            : 'bg-white border-ink shadow-none',
        'aria-invalid:border-alarm',
        className,
      )}
      {...props}
    >
      {char}
      {hasFakeCaret && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-[32px] sm:h-[38px] w-[4px] animate-caret-blink bg-royal" />
        </div>
      )}
    </div>
  );
}

export { InputOTP, InputOTPGroup, InputOTPSlot };
