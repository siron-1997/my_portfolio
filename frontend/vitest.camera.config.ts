import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    include: [
      'tests/camera.test.ts',
      'tests/model.test.ts',
      'tests/portfolio.test.ts',
    ],
    environment: 'node',
  },
});
