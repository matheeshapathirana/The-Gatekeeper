import type { GameEvents } from './types';

type Handler<K extends keyof GameEvents> = (payload: GameEvents[K]) => void;

export function createBus() {
  const handlers = new Map<keyof GameEvents, Set<Handler<never>>>();

  return {
    on<K extends keyof GameEvents>(type: K, handler: Handler<K>) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type)!.add(handler as Handler<never>);
      return () => {
        handlers.get(type)?.delete(handler as Handler<never>);
      };
    },
    emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]) {
      handlers.get(type)?.forEach((h) => (h as Handler<K>)(payload));
    },
  };
}

export const gameBus = createBus();
