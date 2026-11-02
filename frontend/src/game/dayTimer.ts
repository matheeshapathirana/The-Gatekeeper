/** What the server decides about a day: how many emails, how often they arrive, how long the day lasts. */
export type DayRule = { emailCount: number; arrivalSeconds: number; clockSeconds: number };

/** Whole-day clock remaining, given the time the day has been active. Never negative. */
export function secondsLeft(rule: DayRule, activeMs: number): number {
  return Math.max(0, rule.clockSeconds - activeMs / 1000);
}

/** How many emails should have arrived by now: the first at once, then one per interval, capped at the day's count. */
export function arrivalsDue(rule: DayRule, activeMs: number): number {
  return Math.min(rule.emailCount, Math.floor(activeMs / 1000 / rule.arrivalSeconds) + 1);
}
