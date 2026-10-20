import type { ReactNode } from 'react';

// A red "!" and a message. role="alert" makes screen readers announce it when it appears.
export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="flex items-center gap-2 text-sm font-bold text-alarm-ink">
      <span
        aria-hidden="true"
        className="grid size-5 shrink-0 place-items-center rounded-full bg-alarm text-[13px] font-extrabold leading-none text-white"
      >
        !
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </p>
  );
}
