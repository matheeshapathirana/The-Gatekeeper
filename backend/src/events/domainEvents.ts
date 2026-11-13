import { EventEmitter } from 'node:events';

// Everything the server announces after a state change. Payloads never carry passwords, codes or tokens.
export interface DomainEvents {
  'user.registered': { userId: number };
  'user.loggedIn': { userId: number };
  'otp.sent': { userId: number; challengeId: string };
  'otp.failed': { userId: number; challengeId: string; attemptsLeft: number };
  'verdict.recorded': { userId: number; attemptId: string; scenarioId: string; category: string; correct: boolean };
  'ransomware.triggered': { userId: number; attemptId: string; incidentId: string };
  'ransomware.resolved': { userId: number; incidentId: string; solved: boolean };
  // The puzzle service was down, so the incident closed without a penalty.
  'ransomware.unavailable': { userId: number; incidentId: string };
  'day.completed': { userId: number; attemptId: string; day: number; passed: boolean; score: number };
}

export type DomainEventName = keyof DomainEvents;

export const DOMAIN_EVENT_NAMES = [
  'user.registered',
  'user.loggedIn',
  'otp.sent',
  'otp.failed',
  'verdict.recorded',
  'ransomware.triggered',
  'ransomware.resolved',
  'ransomware.unavailable',
  'day.completed',
] as const satisfies readonly DomainEventName[];

export type DomainListener<K extends DomainEventName> = (payload: DomainEvents[K]) => void | Promise<void>;

export interface DomainEventBus {
  on<K extends DomainEventName>(name: K, listener: DomainListener<K>): void;
  // Resolves once every listener has finished, so a route can answer knowing the reactions are stored.
  emit<K extends DomainEventName>(name: K, payload: DomainEvents[K]): Promise<void>;
}

// A typed wrapper around Node's EventEmitter. Routes only emit; they never call a listener directly.
export function createDomainEvents(): DomainEventBus {
  const emitter = new EventEmitter();

  return {
    on(name, listener) {
      emitter.on(name, listener);
    },

    async emit(name, payload) {
      const listeners = emitter.listeners(name) as DomainListener<typeof name>[];
      // Each listener fails on its own: one that throws is logged and the others still run.
      await Promise.all(
        listeners.map(async (listener) => {
          try {
            await listener(payload);
          } catch (error) {
            console.error('domain.listener_failed', name, error instanceof Error ? error.message : 'unknown error');
          }
        }),
      );
    },
  };
}
