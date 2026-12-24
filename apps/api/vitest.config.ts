import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    env: {
      NODE_ENV: 'test',
      USE_MEMORY_DB: 'true',
      MONGODB_URI: '',
    },
    testTimeout: 30000,
    hookTimeout: 60000,
    include: ['src/**/*.test.ts'],
  },
});
