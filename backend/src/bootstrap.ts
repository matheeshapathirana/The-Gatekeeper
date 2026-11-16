import 'dotenv/config';
import { createApp } from './app.js';
import type { Config } from './config.js';
import { createDbClient } from './db/client.js';
import { createBananaClient } from './integrations/bananaClient.js';
import { createConsoleEmailSender, createResendEmailSender, type EmailSender } from './integrations/emailSender.js';

function buildEmailSender(config: Config): EmailSender {
  // loadConfig guarantees a key whenever the transport is resend.
  if (config.EMAIL_TRANSPORT === 'resend' && config.RESEND_API_KEY) {
    return createResendEmailSender({ apiKey: config.RESEND_API_KEY, from: config.EMAIL_FROM });
  }
  return createConsoleEmailSender();
}

// Wires the real database and email sender into the app. Shared by the local server and the Vercel function.
export function createConfiguredApp(config: Config) {
  return createApp({
    db: createDbClient(config.DATABASE_URL),
    config,
    email: buildEmailSender(config),
    puzzles: createBananaClient({ baseUrl: config.BANANA_API_URL, timeoutMs: config.OUTBOUND_TIMEOUT_MS }),
  });
}
