import 'dotenv/config';
import { createApp } from './app.js';
import { createDbClient } from './db/client.js';

const port = Number(process.env.PORT ?? 3000);
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('DATABASE_URL is not set. Copy backend/.env.example to backend/.env.');
  process.exit(1);
}

const db = createDbClient(databaseUrl);

createApp({ db }).listen(port, (error) => {
  if (error) {
    console.error(`Could not start the server on port ${port}:`, error.message);
    process.exit(1);
  }
  console.log(`API listening on http://localhost:${port}`);
});
