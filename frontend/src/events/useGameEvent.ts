import { useEffect, useRef } from 'react';
import { gameBus } from './gameBus';
import type { GameEvents } from './types';

/** Subscribes to a game event while the component is mounted. */
export function useGameEvent<K extends keyof GameEvents>(
  type: K,
  handler: (payload: GameEvents[K]) => void,
) {
  // Keep the latest handler in a ref, so an inline arrow function does not resubscribe on every render.
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });

  useEffect(() => gameBus.on(type, (payload) => latest.current(payload)), [type]);
}
