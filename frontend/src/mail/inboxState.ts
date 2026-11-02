import type { PublicScenario, Verdict, VerdictResult } from '@/events/types';

export type InboxRow = {
  scenario: PublicScenario;
  /** Local `HH:MM` when the email arrived. */
  arrivedAt: string;
  /** `Date.now()` when first opened, or null while unread. */
  openedAt: number | null;
  /** Set from the moment the player decides; null again if a retryable call failed. */
  verdict: Verdict | null;
  result: VerdictResult | null;
  error: string | null;
};

export type InboxState = { rows: InboxRow[]; selectedId: string | null };

export const initialInboxState: InboxState = { rows: [], selectedId: null };

export type InboxAction =
  | { type: 'reset' }
  | { type: 'arrived'; scenario: PublicScenario; arrivedAt: string }
  | { type: 'selected'; scenarioId: string }
  | { type: 'opened'; scenarioId: string; openedAt: number }
  | { type: 'verdictGiven'; scenarioId: string; verdict: Verdict }
  | { type: 'resolved'; scenarioId: string; result: VerdictResult }
  | { type: 'failed'; scenarioId: string; message: string; retryable: boolean };

function updateRow(state: InboxState, scenarioId: string, change: (row: InboxRow) => InboxRow): InboxState {
  if (!state.rows.some((row) => row.scenario.id === scenarioId)) return state;
  return { ...state, rows: state.rows.map((row) => (row.scenario.id === scenarioId ? change(row) : row)) };
}

export function inboxReducer(state: InboxState, action: InboxAction): InboxState {
  switch (action.type) {
    case 'reset':
      return initialInboxState;
    case 'arrived':
      if (state.rows.some((row) => row.scenario.id === action.scenario.id)) return state;
      return {
        ...state,
        rows: [
          ...state.rows,
          { scenario: action.scenario, arrivedAt: action.arrivedAt, openedAt: null, verdict: null, result: null, error: null },
        ],
      };
    case 'selected':
      return state.rows.some((row) => row.scenario.id === action.scenarioId)
        ? { ...state, selectedId: action.scenarioId }
        : state;
    case 'opened':
      return updateRow(state, action.scenarioId, (row) => ({ ...row, openedAt: row.openedAt ?? action.openedAt }));
    case 'verdictGiven':
      return updateRow(state, action.scenarioId, (row) => ({ ...row, verdict: action.verdict, error: null }));
    case 'resolved':
      // A result only belongs to a decision this inbox has seen the player make.
      return updateRow(state, action.scenarioId, (row) => (row.verdict === null ? row : { ...row, result: action.result }));
    case 'failed':
      return updateRow(state, action.scenarioId, (row) => ({
        ...row,
        error: action.message,
        verdict: action.retryable ? null : row.verdict,
      }));
  }
}

export function unreadCount(state: InboxState): number {
  return state.rows.filter((row) => row.openedAt === null).length;
}
