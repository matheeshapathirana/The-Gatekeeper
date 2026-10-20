import { z } from 'zod';

// Trimmed and lower-cased here, so every write and lookup sees the same value.
export const emailField = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1).max(1024),
});

export const resendSchema = z.object({ challengeId: z.uuid() });

// A badly formed code is a 400 and does not use up one of the five attempts.
export const verifySchema = z.object({
  challengeId: z.uuid(),
  code: z.string().regex(/^\d{6}$/),
});

export const registerSchema = z.object({
  email: emailField,
  displayName: z
    .string()
    .trim()
    .min(2)
    .max(24)
    .regex(/^[\p{L}\p{N} _-]+$/u, 'letters, digits, spaces, - and _ only'),
  // bcrypt only reads the first 72 bytes, so more than that would be silently ignored.
  password: z
    .string()
    .min(12)
    .max(64)
    .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, 'at most 72 bytes'),
});
