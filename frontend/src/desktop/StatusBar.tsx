import { useState } from 'react';
import { useGameEvent } from '@/events/useGameEvent';

export const STATUS_IDLE = 'Hover over a link to see where it REALLY goes.';

/** Shows the real destination of the hovered link, like a browser's status bar, and the desk keys. */
export function StatusBar() {
  const [url, setUrl] = useState<string | null>(null);
  useGameEvent('linkHovered', ({ url: hovered }) => setUrl(hovered));

  return (
    <div className="flex items-center gap-3 rounded-xl bg-ink px-4 py-2.5 shadow-[4px_4px_0_0_var(--ink)]">
      <span className="shrink-0 rounded-full border-2 border-ink bg-sun px-2.5 py-1 font-display text-[12px] leading-none text-ink">
        LINK
      </span>
      <div
        role="status"
        aria-label="Status bar"
        className="min-w-0 flex-1 truncate font-mono text-[14px] text-[#b8b8cc]"
      >
        {url ?? STATUS_IDLE}
      </div>
      <span className="hidden shrink-0 whitespace-pre font-mono text-[12px] text-[#8a8aa3] md:block">
        J / K  next · prev     S  safe     R  report
      </span>
    </div>
  );
}
