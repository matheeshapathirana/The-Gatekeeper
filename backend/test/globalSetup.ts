import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { startPrismaDevServer } from '@prisma/dev';

const run = promisify(exec);

// Starts a throwaway local Postgres (Prisma's `prisma dev` server, nothing kept on disk) and builds
// it from the committed migrations, so API tests run against exactly the schema production will have.
// Workers inherit DATABASE_URL.
export default async function setup() {
  const server = await startPrismaDevServer({
    name: `gatekeeper-test-${process.pid}`,
    // Off the defaults (51213–51216), so a `prisma dev` the developer has open does not clash.
    port: 51313,
    databasePort: 51314,
    shadowDatabasePort: 51315,
    streamsPort: 51316,
    persistenceMode: 'stateless',
  });
  const url = server.database.connectionString;

  // DIRECT_URL too: prisma.config.ts prefers it, and the CLI would otherwise load the real one from .env.
  process.env.DATABASE_URL = url;
  process.env.DIRECT_URL = url;

  // Async on purpose: the server runs in this process, so a blocking execSync would stop it answering.
  await run('npx prisma migrate deploy', {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: process.env,
  });

  return () => server.close();
}
