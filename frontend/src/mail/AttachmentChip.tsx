import { useState } from 'react';
import { gameBus } from '@/events/gameBus';
import { useGameEvent } from '@/events/useGameEvent';

export interface AttachmentChipProps {
  scenarioId: string;
  name: string;
  sizeKb: number;
  /** Whether the file can be opened; it can once the email itself is open. */
  enabled: boolean;
}

/**
 * An email's attachment. Clicking it announces `attachmentOpened`; a harmless file then shows its
 * preview below the chip, and a file that could not be opened shows why.
 */
export function AttachmentChip({ scenarioId, name, sizeKb, enabled }: AttachmentChipProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useGameEvent('attachmentPreviewed', (payload) => {
    if (payload.scenarioId !== scenarioId) return;
    setError(null);
    setPreview(payload.preview);
  });
  useGameEvent('attachmentFailed', (payload) => {
    if (payload.scenarioId === scenarioId) setError(payload.message);
  });

  function open() {
    setError(null);
    gameBus.emit('attachmentOpened', { scenarioId });
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <button
        type="button"
        disabled={!enabled}
        onClick={open}
        className="flex w-fit items-center gap-2 rounded-[10px] border-2 border-ink bg-paper px-3 py-2 text-[14px] font-bold text-ink enabled:cursor-pointer enabled:hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span aria-hidden="true">📎</span>
        {name}
        <span className="font-normal text-muted">({sizeKb} KB)</span>
      </button>

      {preview !== null && (
        <p className="w-full whitespace-pre-line rounded-[10px] border-2 border-letter-edge bg-white px-4 py-3 text-[16px] leading-normal text-ink">
          {preview}
        </p>
      )}
      {error !== null && (
        <p role="alert" className="text-[14px] font-bold text-ink">
          {error}
        </p>
      )}
    </div>
  );
}
