import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { startPrismaDevServer } from '@prisma/dev';

const run = promisify(exec);

export default async function setup() {
  const server = await startPrismaDevServer({
    name: `gatekeeper-test-${process.pid}`,
    port: 51313,
    databasePort: 51314,
    shadowDatabasePort: 51315,
    streamsPort: 51316,
    persistenceMode: 'stateless',
  });
  const url = server.database.connectionString;

  process.env.DATABASE_URL = url;
  process.env.DIRECT_URL = url;

  await run('npx prisma migrate deploy', {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: process.env,
  });

  return () => server.close();
}
