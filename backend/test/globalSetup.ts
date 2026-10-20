import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Builds a throwaway SQLite file from the committed migrations, so API tests run
// against exactly the schema production will have. Workers inherit DATABASE_URL.
export default function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'gatekeeper-test-'));
  const file = join(dir, 'test.db').replaceAll('\\', '/');
  process.env.DATABASE_URL = `file:${file}`;

  execSync('npx prisma migrate deploy', {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: process.env,
    stdio: 'pipe',
  });

  return () => rmSync(dir, { recursive: true, force: true });
}
