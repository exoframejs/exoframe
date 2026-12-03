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
    // run in single threaded mode to prevent container conflicts during tests
    threads: false,
  },
});
