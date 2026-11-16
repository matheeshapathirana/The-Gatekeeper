import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

// `maxConnections` is for tests: the throwaway Postgres (@prisma/dev) mixes up statements sent on
// different connections at the same moment, so the test client uses one connection and queues instead.
export function createDbClient(databaseUrl: string, options: { maxConnections?: number } = {}) {
  const adapter = new PrismaPg({ connectionString: databaseUrl, max: options.maxConnections });
  return new PrismaClient({ adapter });
}

export type DbClient = ReturnType<typeof createDbClient>;
