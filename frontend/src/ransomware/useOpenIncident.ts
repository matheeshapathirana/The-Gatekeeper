import { useState } from 'react';
import { useGameEvent } from '@/events/useGameEvent';

/**
 * The ransomware incident the lock screen must show, or null when none is open. An incident is
 * open from `ransomwareTriggered` until `ransomwareResolved` for that same id, or the next
 * `dayStarted`. When a second one starts while the first is open, the first stays on screen and
 * the second follows once the first is resolved.
 */
export function useOpenIncident(): string | null {
  const [open, setOpen] = useState<string[]>([]);

  useGameEvent('ransomwareTriggered', ({ incidentId }) =>
    setOpen((ids) => (ids.includes(incidentId) ? ids : [...ids, incidentId])),
  );
  useGameEvent('ransomwareResolved', ({ incidentId }) =>
    setOpen((ids) => (ids.includes(incidentId) ? ids.filter((id) => id !== incidentId) : ids)),
  );
  useGameEvent('dayStarted', () => setOpen((ids) => (ids.length === 0 ? ids : [])));

  return open[0] ?? null;
}
