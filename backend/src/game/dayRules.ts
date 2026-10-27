// docs/02-gameplay.md §3: how many emails a day serves, how often they arrive, and how long it lasts.
export interface DayRule {
  emailCount: number;
  arrivalSeconds: number;
  clockSeconds: number;
}

export const dayRules = {
  1: { emailCount: 6, arrivalSeconds: 20, clockSeconds: 180 },
  2: { emailCount: 8, arrivalSeconds: 18, clockSeconds: 210 },
  3: { emailCount: 8, arrivalSeconds: 18, clockSeconds: 210 },
  4: { emailCount: 10, arrivalSeconds: 15, clockSeconds: 240 },
  5: { emailCount: 12, arrivalSeconds: 12, clockSeconds: 240 },
} as const satisfies Record<number, DayRule>;

export type Day = keyof typeof dayRules;
