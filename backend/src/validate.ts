import type { z } from 'zod';
import { AppError } from './errors.js';

// Throws 400 VALIDATION naming the fields that failed, never the values that were submitted.
export function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (result.success) return result.data;

  const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.') || 'body'))];
  throw new AppError(400, 'VALIDATION', `Check these fields: ${fields.join(', ')}.`, { fields });
}
