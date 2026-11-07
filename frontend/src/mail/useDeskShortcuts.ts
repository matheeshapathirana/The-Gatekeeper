import { useEffect, useRef } from 'react';
import { canDecide, decide } from './decide';
import type { InboxRow } from './inboxState';

export type DeskShortcutsArgs = {
  enabled: boolean;
  rows: InboxRow[];
  selectedId: string | null;
  cardOpen: boolean;
  onSelect(id: string): void;
  onCloseCard(): void;
};

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
    return true;
  }
  return target.closest('[contenteditable]:not([contenteditable="false"])') !== null;
}

/**
 * The desk's keys (docs/02 §10): J / K move through the inbox, S / R decide the open email,
 * Esc closes the feedback card. While the card is open only Esc works.
 */
export function useDeskShortcuts(args: DeskShortcutsArgs): void {
  // One listener for the life of the desk; it reads the latest rows and selection from here.
  const latest = useRef(args);
  useEffect(() => {
    latest.current = args;
  });

  const { enabled } = args;
  useEffect(() => {
    if (!enabled) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || isTyping(event.target)) return;
      const { rows, selectedId, cardOpen, onSelect, onCloseCard } = latest.current;
      const key = event.key.toLowerCase();

      if (cardOpen) {
        if (key === 'escape') onCloseCard();
        return;
      }

      const index = rows.findIndex((row) => row.scenario.id === selectedId);
      if (key === 'j' || key === 'k') {
        if (rows.length === 0) return;
        const next = index === -1 ? 0 : Math.min(rows.length - 1, Math.max(0, index + (key === 'j' ? 1 : -1)));
        if (next !== index) onSelect(rows[next].scenario.id);
        return;
      }

      if (key === 's' || key === 'r') {
        const row = rows[index];
        if (!row || !canDecide(row)) return;
        const verdict = key === 's' ? 'safe' : 'report';
        decide(row, verdict);
        // Keys can come faster than the inbox re-renders; mark the row decided until the next render says otherwise.
        latest.current = { ...latest.current, rows: rows.map((r) => (r === row ? { ...r, verdict } : r)) };
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
