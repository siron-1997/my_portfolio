import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:' + (process.env.PREVIEW_PORT || '17832');
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});

try {
  for (const [width, reducedMotion, manual] of [
    ...(process.env.DESKTOP_ONLY ? [] : [[390, 'no-preference', true]]),
    [1280, 'reduce', true],
    [1280, 'no-preference', false],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height: 780 },
      reducedMotion,
    });
    try {
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.route('**/*', (route) =>
        route
          .request()
          .url()
          .startsWith(base + '/')
          ? route.continue()
          : route.abort(),
      );
      const response = await page.goto(base);
      assert.equal(response.status(), 200);
      const button = page.getByRole('button', { name: '空を3Dで体験する' });
      if (manual) {
        await button.waitFor();
        await page
          .getByRole('heading', { name: 'Symphony', level: 1 })
          .waitFor();
        assert.equal(await page.locator('canvas').count(), 0);
        await button.focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction(
          () => document.activeElement?.id === 'portal-title',
        );
      }
      await page.locator('canvas').first().waitFor();
      await page
        .locator('[aria-label="風景を読み込んでいます"]')
        .waitFor({ state: 'detached' });
      assert.equal((await page.locator('canvas').count()) > 0, true);
      assert.equal(await button.count(), 0);
      const skip = page.locator('a[href="#works-title"]');
      await skip.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(
        () => document.activeElement?.id === 'works-title',
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      assert.deepEqual(errors, []);
      console.info('Home OK', width, reducedMotion, manual ? '手動' : '自動');
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
