import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    include: [
      'tests/contactDelivery.test.ts',
      'tests/performance.test.ts',
      'tests/camera.test.ts',
      'tests/flightLights.test.ts',
      'tests/model.test.ts',
      'tests/river.test.ts',
      'tests/terrain.test.ts',
      'tests/weather.test.ts',
      'tests/portfolio.test.ts',
    ],
    environment: 'node',
  },
});
