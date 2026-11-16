import { useState } from 'react';
import { urlParts } from '@/browser/urlParts';
import { useGameEvent } from '@/events/useGameEvent';
import { cn } from '@/lib/utils';

export const STATUS_IDLE = 'Hover over a link to see where it REALLY goes.';

/** Shows the real destination of the hovered link, like a browser's status bar, and the desk keys. */
export function StatusBar() {
  const [url, setUrl] = useState<string | null>(null);
  useGameEvent('linkHovered', ({ url: hovered }) => setUrl(hovered));

  const parts = url === null ? null : urlParts(url);

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-xl px-4 py-2.5 shadow-[4px_4px_0_0_var(--ink)]',
        parts ? 'border-3 border-alarm bg-[#2a1b3d]' : 'bg-ink',
      )}
    >
      <span
        className={cn(
          'shrink-0 rounded-full border-2 border-ink px-2.5 py-1 font-display text-[12px] leading-none',
          parts ? 'bg-alarm text-paper' : 'bg-sun text-ink',
        )}
      >
        LINK
      </span>
      <div
        role="status"
        aria-label="Status bar"
        className={cn('min-w-0 flex-1 truncate font-mono', parts ? 'text-[16px] text-white' : 'text-[14px] text-[#b8b8cc]')}
      >
        {parts ? (
          <>
            {parts.scheme}
            <strong className="text-sun underline">{parts.host}</strong>
            {parts.rest}
          </>
        ) : (
          STATUS_IDLE
        )}
      </div>
      {parts ? (
        <span className="shrink-0 rounded-full border-2 border-ink bg-sun px-2.5 py-1 font-display text-[12px] leading-none text-ink">
          REAL DESTINATION
        </span>
      ) : (
        <span className="hidden shrink-0 whitespace-pre font-mono text-[12px] text-[#8a8aa3] md:block">
          J / K  next · prev     S  safe     R  report
        </span>
      )}
    </div>
  );
}
