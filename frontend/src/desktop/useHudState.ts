import { useReducer } from 'react';
import { useGameEvent } from '@/events/useGameEvent';

export type HudState = {
  day: number | null;
  clockSeconds: number;
  score: number;
  /** Points the last decision earned or cost; 0 until the player decides. */
  lastDelta: number;
  breach: number;
  arrived: ReadonlySet<string>;
  opened: ReadonlySet<string>;
};

export const initialHudState: HudState = {
  day: null,
  clockSeconds: 0,
  score: 0,
  lastDelta: 0,
  breach: 0,
  arrived: new Set(),
  opened: new Set(),
};

export function unreadCount(state: HudState): number {
  let unread = 0;
  for (const id of state.arrived) if (!state.opened.has(id)) unread += 1;
  return unread;
}

const clampBreach = (breach: number) => Math.min(100, Math.max(0, breach));

/** Keeps the HUD figures in step with the game bus. */
export function useHudState(): HudState {
  const [state, update] = useReducer(
    (current: HudState, change: (s: HudState) => HudState) => change(current),
    initialHudState,
  );

  useGameEvent('dayStarted', ({ day, clockSeconds }) =>
    update(() => ({ ...initialHudState, day, clockSeconds })),
  );
  useGameEvent('emailArrived', ({ scenario }) =>
    update((s) => ({ ...s, arrived: new Set(s.arrived).add(scenario.id) })),
  );
  useGameEvent('emailOpened', ({ scenarioId }) =>
    update((s) => ({ ...s, opened: new Set(s.opened).add(scenarioId) })),
  );
  useGameEvent('verdictResolved', ({ result }) =>
    update((s) => ({ ...s, score: result.score, lastDelta: result.scoreDelta, breach: clampBreach(result.breach) })),
  );
  useGameEvent('breachChanged', ({ breach }) =>
    update((s) => ({ ...s, breach: clampBreach(breach) })),
  );

  return state;
}
