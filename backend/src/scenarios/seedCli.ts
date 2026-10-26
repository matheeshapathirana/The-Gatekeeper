import 'dotenv/config';
import { createDbClient } from '../db/client.js';
import { loadScenarios } from './load.js';
import { seedScenarios } from './seed.js';

// `npm run db:seed -w backend`. Validates the files first, so a bad file changes nothing.
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set. Copy backend/.env.example to backend/.env and fill it in.');
  process.exit(1);
}

const scenarios = loadScenarios();
const db = createDbClient(url);
try {
  console.log(`Seeded ${await seedScenarios(db, scenarios)} scenarios.`);
} finally {
  await db.$disconnect();
}
