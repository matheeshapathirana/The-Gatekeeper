import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig, type Config } from './config.js';
import { createDbClient } from './db/client.js';
import {
  createConsoleEmailSender,
  createResendEmailSender,
  type EmailSender,
} from './integrations/emailSender.js';
import { createHibpClient } from './integrations/hibpClient.js';

function readConfig(): Config {
  try {
    return loadConfig(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    console.error('Copy backend/.env.example to backend/.env and fill it in.');
    process.exit(1);
  }
}

function buildEmailSender(config: Config): EmailSender {
  // loadConfig guarantees a key whenever the transport is resend.
  if (config.EMAIL_TRANSPORT === 'resend' && config.RESEND_API_KEY) {
    return createResendEmailSender({ apiKey: config.RESEND_API_KEY, from: config.EMAIL_FROM });
  }
  return createConsoleEmailSender();
}

const config = readConfig();
const db = createDbClient(config.DATABASE_URL);
const hibp = createHibpClient({ baseUrl: config.HIBP_API_URL, timeoutMs: config.OUTBOUND_TIMEOUT_MS });

createApp({ db, config, hibp, email: buildEmailSender(config) }).listen(config.PORT, (error) => {
  if (error) {
    console.error(`Could not start the server on port ${config.PORT}:`, error.message);
    process.exit(1);
  }
  console.log(`API listening on http://localhost:${config.PORT}`);
});
