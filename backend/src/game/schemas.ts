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

// The puzzle's answer is one digit; a string like "7" is rejected rather than coerced.
export const answerSchema = z.object({
  answer: z.number().int().min(0).max(9),
});

// 'breach' is never accepted here: only the server ends a day that way, from a verdict.
export const finishAttemptSchema = z.object({
  reason: z.enum(['clock', 'all_decided']),
});
