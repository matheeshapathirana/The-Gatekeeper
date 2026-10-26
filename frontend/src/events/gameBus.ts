import type { GameEvents } from './types';

type Handler<K extends keyof GameEvents> = (payload: GameEvents[K]) => void;

// A small typed publish/subscribe object (docs/05 §3). Components announce what happened;
// anything interested subscribes, so the parts never call each other directly.
export function createBus() {
  const handlers = new Map<keyof GameEvents, Set<Handler<never>>>();

  return {
    /** Subscribes to one event. Returns the function that unsubscribes. */
    on<K extends keyof GameEvents>(type: K, handler: Handler<K>) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type)!.add(handler as Handler<never>);
      return () => {
        handlers.get(type)?.delete(handler as Handler<never>);
      };
    },
    /** Calls every handler of this event, in subscription order. */
    emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]) {
      handlers.get(type)?.forEach((h) => (h as Handler<K>)(payload));
    },
  };
}

export const gameBus = createBus();
