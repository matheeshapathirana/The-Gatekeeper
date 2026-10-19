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
    // stop with a clear error when DATABASE_URL is not set.
    url: process.env.DATABASE_URL,
  },
});
