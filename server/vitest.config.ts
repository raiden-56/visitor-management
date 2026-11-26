import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://test:test@localhost:5999/test',
      JWT_ACCESS_SECRET: 'test-access-secret-0123456789abcdefghijkl',
      JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789abcdefghijk',
      FILE_URL_SECRET: 'test-file-secret-0123456789abcdefghijklmno',
      UPLOAD_DIR: './.test-uploads',
    },
  },
});
