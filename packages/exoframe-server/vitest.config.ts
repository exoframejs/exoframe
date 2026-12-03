import { fileURLToPath } from 'url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      'exoframe-client': fileURLToPath(new URL('../exoframe-client/index.ts', import.meta.url)),
    },
  },
  test: {
    // increased timeouts for slower CI runners
    testTimeout: 120000,
    hookTimeout: 120000,
    // run test files one at a time to prevent container conflicts during tests
    fileParallelism: false,
  },
});
