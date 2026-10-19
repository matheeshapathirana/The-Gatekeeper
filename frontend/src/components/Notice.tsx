import type { ReactNode } from 'react';

// A calm, non-error message such as "You're registered". role="status" is announced politely.
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="rounded-xl border-3 border-border bg-secondary-background px-4 py-3 text-sm font-bold text-ink"
    >
      {children}
    </p>
  );
}
