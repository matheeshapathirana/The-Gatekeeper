import { useEffect, useRef, useState } from 'react';
import { gameBus } from '../events/gameBus';
import { secondsLeft as secondsLeftFor, type DayRule } from './dayTimer';

const TICK_MS = 1000;
const MAX_TICK_MS = 5000;

type Clock = { rule: DayRule | null; activeMs: number };

/**
 * The day's pausable clock. Counts active time while `running` and the tab is visible;
 * hidden time is never counted. Ends the day (`dayEnded` with reason `clock`) once per rule.
 */
export function useDayClock(
  rule: DayRule | null,
  running: boolean,
): { secondsLeft: number; activeMs: number } {
  const [clock, setClock] = useState<Clock>({ rule, activeMs: 0 });
  // Reasons the clock is paused. Only 'hidden' for now; a later task adds 'ransomware'.
  const pauseReasons = useRef(new Set<string>());
  const endedRule = useRef<DayRule | null>(null);

  // A different rule object means a new day: its clock starts from zero.
  const activeMs = clock.rule === rule ? clock.activeMs : 0;
  const secondsLeft = rule ? secondsLeftFor(rule, activeMs) : 0;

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
      }));
    }, TICK_MS);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', syncHidden);
    };
  }, [rule, running]);

  useEffect(() => {
    if (!rule || !running || secondsLeft > 0 || endedRule.current === rule) return;
    endedRule.current = rule;
    gameBus.emit('dayEnded', { reason: 'clock' });
  }, [rule, running, secondsLeft]);

  return { secondsLeft, activeMs };
}
