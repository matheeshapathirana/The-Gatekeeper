import { gameBus } from '@/events/gameBus';
import type { Verdict } from '@/events/types';
import type { InboxRow } from './inboxState';

const MAX_SECONDS = 3600;

export function canDecide(row: InboxRow): boolean {
  return row.openedAt !== null && row.verdict === null;
}

export function decideAt(scenarioId: string, openedAt: number, verdict: Verdict): void {
  const seconds = Math.min(MAX_SECONDS, Math.max(0, (Date.now() - openedAt) / 1000));
  gameBus.emit('verdictGiven', { scenarioId, verdict, seconds });
}

export function decide(row: InboxRow, verdict: 'safe' | 'report'): void {
  if (row.openedAt === null) return;
  decideAt(row.scenario.id, row.openedAt, verdict);
}
