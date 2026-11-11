import { useEffect, useRef, useState } from 'react';
import { gameBus } from '../events/gameBus';
import { useGameEvent } from '../events/useGameEvent';
import { secondsLeft as secondsLeftFor, type DayRule } from './dayTimer';

const TICK_MS = 1000;
const MAX_TICK_MS = 5000;
// A solved ransomware incident costs this much of the day's time left (not of its active time).
const RANSOMWARE_PENALTY_MS = 30_000;

type Clock = { rule: DayRule | null; activeMs: number; penaltyMs: number };

/**
 * The day's pausable clock. Counts active time while `running` and the tab is visible;
 * hidden time is never counted, and neither is time while a ransomware lock is open. A solved incident
 * takes 30 s off `secondsLeft` through a separate penalty, so `activeMs` (which schedules arrivals) stays pure.
 * Ends the day (`dayEnded` with reason `clock`) once per rule.
 */
export function useDayClock(
  rule: DayRule | null,
  running: boolean,
): { secondsLeft: number; activeMs: number } {
  const [clock, setClock] = useState<Clock>({ rule, activeMs: 0, penaltyMs: 0 });
  // Reasons the clock is paused: 'hidden' (tab) and 'ransomware' (an incident is open).
  const pauseReasons = useRef(new Set<string>());
  const openIncidents = useRef(new Set<string>());
  const endedRule = useRef<DayRule | null>(null);
  // Bumped on every resolved incident, so the end check runs again once the last lock lifts.
  const [resolvedCount, setResolvedCount] = useState(0);

  // A different rule object means a new day: its clock starts from zero.
  const activeMs = clock.rule === rule ? clock.activeMs : 0;
  const penaltyMs = clock.rule === rule ? clock.penaltyMs : 0;
  const secondsLeft = rule ? secondsLeftFor(rule, activeMs + penaltyMs) : 0;

  // Each open incident by id: the lock lasts until every one is resolved, and an unknown or repeated id does nothing.
  const syncLock = () => {
    if (openIncidents.current.size > 0) pauseReasons.current.add('ransomware');
    else pauseReasons.current.delete('ransomware');
  };

  useGameEvent('ransomwareTriggered', ({ incidentId }) => {
    openIncidents.current.add(incidentId);
    syncLock();
  });

  useGameEvent('ransomwareResolved', ({ incidentId, solved }) => {
    if (!openIncidents.current.delete(incidentId)) return;
    syncLock();
    setResolvedCount((n) => n + 1);
    if (!solved || !rule) return;
    setClock((prev) => ({
      rule,
      activeMs: prev.rule === rule ? prev.activeMs : 0,
      penaltyMs: (prev.rule === rule ? prev.penaltyMs : 0) + RANSOMWARE_PENALTY_MS,
    }));
  });

  // A stale lock from an old day must not freeze the new one.
  useGameEvent('dayStarted', () => {
    openIncidents.current.clear();
    syncLock();
  });

  useEffect(() => {
    if (!rule || !running) return;
    const reasons = pauseReasons.current;
    let lastTick = performance.now();

    const syncHidden = () => {
      if (document.hidden) reasons.add('hidden');
      else reasons.delete('hidden');
      // Whatever happened while paused is never counted.
      lastTick = performance.now();
    };
    syncHidden();
    document.addEventListener('visibilitychange', syncHidden);

    const timer = setInterval(() => {
      const now = performance.now();
      const elapsed = Math.min(MAX_TICK_MS, now - lastTick);
      lastTick = now;
      if (reasons.size > 0 || elapsed <= 0) return;
      setClock((prev) => ({
        rule,
        activeMs: (prev.rule === rule ? prev.activeMs : 0) + elapsed,
        penaltyMs: prev.rule === rule ? prev.penaltyMs : 0,
      }));
    }, TICK_MS);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', syncHidden);
    };
  }, [rule, running]);

  // The day cannot end under a lock screen: a penalty that empties the clock while another incident
  // is open ends it once that one is resolved too.
  useEffect(() => {
    if (!rule || !running || secondsLeft > 0 || endedRule.current === rule) return;
    if (openIncidents.current.size > 0) return;
    endedRule.current = rule;
    gameBus.emit('dayEnded', { reason: 'clock' });
  }, [rule, running, secondsLeft, resolvedCount]);

  return { secondsLeft, activeMs };
}
