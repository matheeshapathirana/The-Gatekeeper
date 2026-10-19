import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: ['./test/globalSetup.ts'],
    // One shared SQLite file, so test files run one after another.
    fileParallelism: false,
    testTimeout: 15000,
  },
});
