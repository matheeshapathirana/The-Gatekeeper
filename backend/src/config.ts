import { z } from 'zod';

const schema = z
  .object({
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
    JWT_TTL_MINUTES: z.coerce.number().int().positive().default(120),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    EMAIL_TRANSPORT: z.enum(['resend', 'console']).default('console'),
    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.string().min(1).default('The Gatekeeper <security@mail.example.com>'),
    BANANA_API_URL: z.url().default('https://marcconrad.com/uob/banana/api.php'),
    OUTBOUND_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
    // Dev only: replaces every day's arrival pace. Leave unset to use dayRules.
    ARRIVAL_SECONDS: z.coerce.number().positive().optional(),
  })
  .superRefine((config, ctx) => {
    if (config.EMAIL_TRANSPORT === 'resend' && !config.RESEND_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['RESEND_API_KEY'],
        message: 'is required when EMAIL_TRANSPORT is resend',
      });
    }
  });

export type Config = z.output<typeof schema>;

// Throws one Error that lists every problem, so a bad .env is fixed in one go.
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  // An empty value in .env ("KEY=") counts as not set.
  const present = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  const result = schema.safeParse(present);
  if (result.success) return result.data;

  const problems = result.error.issues.map((issue) => {
    const key = issue.path.join('.');
    const message = issue.message === 'Invalid input: expected string, received undefined' ? 'is required' : issue.message;
    return `  ${key}: ${message}`;
  });
  throw new Error(`Invalid configuration:\n${problems.join('\n')}`);
}
