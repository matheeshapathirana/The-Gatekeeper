import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Read by the Prisma CLI (migrate, generate, studio). The app itself connects in src/db/client.ts.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // process.env rather than Prisma's env() helper: env() throws when the variable is missing,
    // which would break `prisma generate` on a fresh clone or in CI. migrate commands still
    // stop with a clear error when neither URL is set.
    // DIRECT_URL skips the connection pooler, which migrations need; the app uses the pooled DATABASE_URL.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
