import { useState } from 'react';
import { gameBus } from '@/events/gameBus';

export interface SenderLineProps {
  scenarioId: string;
  name: string;
  address: string;
}

/** The sender's display name; clicking it reveals the real address, which is where lookalikes give themselves away. */
export function SenderLine({ scenarioId, name, address }: SenderLineProps) {
  const [inspected, setInspected] = useState<ReadonlySet<string>>(new Set());
  const shown = inspected.has(scenarioId);

  function reveal() {
    if (shown) return;
    setInspected((seen) => new Set(seen).add(scenarioId));
    gameBus.emit('senderInspected', { scenarioId });
  }

  return (
    <div className="flex items-baseline gap-2.5">
      <span className="text-[15px] font-bold text-muted">From:</span>
      <button
        type="button"
        aria-expanded={shown}
        onClick={reveal}
        className="rounded text-[17px] font-extrabold text-ink underline decoration-dotted underline-offset-4 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal"
      >
        {name}
      </button>
      {shown && <span className="font-mono text-[14px] text-muted">{`<${address}>`}</span>}
    </div>
  );
}
