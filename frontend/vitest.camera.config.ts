import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    include: [
      'tests/contactDelivery.test.ts',
      'tests/revalidate.test.ts',
      'tests/sitemap.test.ts',
      'tests/performance.test.ts',
      'tests/camera.test.ts',
      'tests/passage.test.ts',
      'tests/model.test.ts',
      'tests/river.test.ts',
      'tests/terrain.test.ts',
      'tests/weather.test.ts',
      'tests/portfolio.test.ts',
      'tests/works.test.ts',
      'tests/seo.test.ts',
      'tests/notes.test.ts',
      'tests/navigation.test.ts',
      'tests/logo.test.ts',
      'tests/planeModel.test.ts',
      'tests/ar400Model.test.ts',
      'tests/productTour.test.ts',
      'tests/disableScroll.test.ts',
    ],
    environment: 'node',
  },
});
