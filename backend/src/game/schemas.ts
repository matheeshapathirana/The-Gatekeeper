import { z } from 'zod';

export const startAttemptSchema = z.object({
  day: z.literal([1, 2, 3, 4, 5]),
});

export const verdictSchema = z.object({
  scenarioId: z.string().min(1).max(100),
  verdict: z.enum(['safe', 'report', 'signed_in']),
  // Seconds from opening the email to deciding; a day never lasts longer than an hour.
  seconds: z.number().min(0).max(3600),
});
