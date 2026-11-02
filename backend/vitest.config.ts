import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: ['./test/globalSetup.ts'],
    // One shared database, so test files run one after another.
    fileParallelism: false,
    testTimeout: 15000,
  },
  server: {
    allowedHosts: ['getakeeper-demo.matheeshapathirana.dev'],
  },
});
