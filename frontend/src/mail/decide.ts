import { gameBus } from '@/events/gameBus';
import type { InboxRow } from './inboxState';

// The server rejects anything outside this range (docs/03 §8).
const MAX_SECONDS = 3600;

/** An email can be decided once it is opened, and only once. */
export function canDecide(row: InboxRow): boolean {
  return row.openedAt !== null && row.verdict === null;
}

/** Announces the player's call on an email. The buttons and the S / R keys both come through here. */
export function decide(row: InboxRow, verdict: 'safe' | 'report'): void {
  if (row.openedAt === null) return;
  // The wall clock can jump, so clamp rather than trust the difference.
  const seconds = Math.min(MAX_SECONDS, Math.max(0, (Date.now() - row.openedAt) / 1000));
  gameBus.emit('verdictGiven', { scenarioId: row.scenario.id, verdict, seconds });
}
