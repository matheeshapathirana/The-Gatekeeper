import type { ReactNode } from 'react';

// The blue wall with the logo top-left and one centred card, shared by every auth screen.
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-wall">
      <div className="absolute left-4 top-6 flex items-center gap-3.5 sm:left-12 sm:top-10">
        <div
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-xl border-3 border-ink bg-sun font-display text-[28px] leading-none text-ink shadow-mark"
        >
          G
        </div>
        <span className="font-display text-[26px] leading-none text-ink">THE GATEKEEPER</span>
      </div>
      <main className="mx-auto grid min-h-dvh w-full max-w-[552px] place-items-center px-4 py-24">
        <div className="w-full">{children}</div>
      </main>
    </div>
  );
}
