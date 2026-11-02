const pad = (n: number) => String(n).padStart(2, '0');

/** The player's local time as `HH:MM`, shown beside each email in the inbox. */
export function formatArrivalTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
