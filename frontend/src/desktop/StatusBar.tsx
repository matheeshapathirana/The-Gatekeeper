import { useState } from 'react';
import { useGameEvent } from '@/events/useGameEvent';

/** Shows the real destination of the hovered link, like a browser's status bar. */
export function StatusBar() {
  const [url, setUrl] = useState<string | null>(null);
  useGameEvent('linkHovered', ({ url: hovered }) => setUrl(hovered));

  return (
    <div
      role="status"
      aria-label="Status bar"
      className="min-h-10 border-t-3 border-ink bg-paper px-4 py-2 font-mono text-[13px] text-ink sm:px-6"
    >
      {url ?? <span className="text-muted">Ready</span>}
    </div>
  );
}
