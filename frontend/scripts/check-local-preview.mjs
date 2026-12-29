import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:' + (process.env.PREVIEW_PORT || '17832');
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});

try {
  // 画面が 404 でも loading.tsx が先に 200 を返すことがある。
  const missing = await browser.newPage();
  try {
    const response = await missing.goto(base + '/works/3d/not-published', {
      timeout: 60000,
    });
    assert.equal(response.status(), 404);
    await missing
      .getByRole('heading', { name: /ページが.*見つかりません/ })
      .waitFor();
    console.info('未登録の3D作品 404 OK');
  } finally {
    await missing.close();
  }

  for (const [width, height, reducedMotion] of [
    ...(process.env.DESKTOP_ONLY
      ? []
      : [
          [390, 844, 'no-preference'],
          [568, 320, 'no-preference'],
        ]),
    [1280, 780, 'reduce'],
    [1280, 780, 'no-preference'],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 768,
      hasTouch: width < 768,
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
      await page.route('**/api/getCurrentWeather', (route) =>
        route.fulfill({ status: 204 }),
      );
      const response = await page.goto(base);
      assert.equal(response.status(), 200);
      await page.getByRole('heading', { name: 'Symphony', level: 1 }).waitFor();
      // 画面を操作する前に、雨のレイヤーとは別の3Dシーンが起動すること。
      await page.locator('canvas[data-passage]').waitFor();
      await page
        .locator('[aria-label="風景を読み込んでいます"]')
        .waitFor({ state: 'detached' });
      assert.equal(
        await page.getByRole('button', { name: '空を3Dで体験する' }).count(),
        0,
      );
      if (width > height && height <= 540) {
        await page.evaluate(() => document.fonts.ready);
        const fits = await page.locator('#portal-title').evaluate((title) => {
          const role = title.previousElementSibling.getBoundingClientRect();
          const lead = title.nextElementSibling.getBoundingClientRect();
          const heading = title.getBoundingClientRect();
          return role.right <= heading.left && heading.right <= lead.left;
        });
        assert.ok(fits, '横向きで肩書き・タイトル・紹介文が重なっています');
      }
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
      console.info('Home OK', width, height, reducedMotion, '自動');
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
