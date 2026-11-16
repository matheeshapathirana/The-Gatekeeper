import { useState } from 'react';
import { gameBus } from '@/events/gameBus';
import { Avatar } from './Avatar';

export interface SenderLineProps {
  scenarioId: string;
  name: string;
  address: string;
  /** The arrival time, shown under the name as "to me · Today 09:14". */
  arrivedAt?: string;
}

/** The sender's name and avatar; "click to show address" reveals the real address, where lookalikes give themselves away. */
export function SenderLine({ scenarioId, name, address, arrivedAt }: SenderLineProps) {
  const [inspected, setInspected] = useState<ReadonlySet<string>>(new Set());
  const shown = inspected.has(scenarioId);

  function reveal() {
    if (shown) return;
    setInspected((seen) => new Set(seen).add(scenarioId));
    gameBus.emit('senderInspected', { scenarioId });
  }

  return (
    <div className="flex items-center gap-3">
      <Avatar name={name} size="lg" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[17px] font-extrabold text-ink">{name}</span>
          <button
            type="button"
            aria-expanded={shown}
            onClick={reveal}
            className="rounded-[6px] border-[1.5px] border-dashed border-royal bg-[#e8ecff] px-2 py-0.5 text-[12px] font-extrabold text-royal focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal"
          >
            {shown ? 'address shown' : 'click to show address'}
          </button>
          {shown && <span className="font-mono text-[14px] text-muted">{`<${address}>`}</span>}
        </div>
        {arrivedAt && <span className="text-[13px] text-muted">to me · Today {arrivedAt}</span>}
      </div>
    </div>
  );
}
