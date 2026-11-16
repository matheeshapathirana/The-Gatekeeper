import type { Express } from 'express';
import { createApp } from '../../src/app.js';
import { loadConfig, type Config } from '../../src/config.js';
import { createDbClient, type DbClient } from '../../src/db/client.js';
import { createSseHub, type SseHub } from '../../src/sse/sseHub.js';
import { FakePuzzleProvider, RecordingEmailSender } from './fakes.js';

export interface TestClock {
  current: Date;
  advance(ms: number): void;
}

export interface TestContext {
  app: Express;
  db: DbClient;
  config: Config;
  clock: TestClock;
  email: RecordingEmailSender;
  puzzles: FakePuzzleProvider;
  sse: SseHub;
  close(): Promise<void>;
}

// One database connection per test file; the file itself is built by test/globalSetup.ts.
let sharedDb: DbClient | undefined;

function getDb(): DbClient {
  if (sharedDb) return sharedDb;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set; test/globalSetup.ts should have set it.');
  sharedDb = createDbClient(url, { maxConnections: 1 });
  return sharedDb;
}

// Children before parents, so foreign keys never block a delete.
async function emptyAllTables(db: DbClient) {
  await db.$transaction([
    db.verdict.deleteMany(),
    db.ransomwareIncident.deleteMany(),
    db.attemptScenario.deleteMany(),
    db.dayAttempt.deleteMany(),
    db.loginChallenge.deleteMany(),
    db.auditLog.deleteMany(),
    db.topicStat.deleteMany(),
    db.scenario.deleteMany(),
    db.user.deleteMany(),
  ]);
}

export async function createTestContext(): Promise<TestContext> {
  const db = getDb();
  await emptyAllTables(db);

  const config = loadConfig({
    DATABASE_URL: process.env.DATABASE_URL,
    JWT_SECRET: 'test-secret-'.padEnd(48, 'x'),
    COOKIE_SECURE: 'false',
    EMAIL_TRANSPORT: 'console',
  });

  const clock: TestClock = {
    current: new Date('2026-10-19T12:00:00.000Z'),
    advance(ms) {
      this.current = new Date(this.current.getTime() + ms);
    },
  };

  const email = new RecordingEmailSender();

  const puzzles = new FakePuzzleProvider();

  const sse = createSseHub();

  const app = createApp({ db, config, email, puzzles, sse, now: () => clock.current });

  return {
    app,
    db,
    config,
    clock,
    email,
    puzzles,
    sse,
    async close() {
      sharedDb = undefined;
      await db.$disconnect();
    },
  };
}
