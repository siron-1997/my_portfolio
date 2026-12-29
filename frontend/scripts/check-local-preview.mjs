import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:' + (process.env.PREVIEW_PORT || '17832');
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});

/** 表示している文だけで、3D作品の操作ボタンを見つけられること。 */
async function checkTourAction(page, width) {
  const [visible, hidden] =
    width <= 960 ? ['操作へ', '動かして見る'] : ['動かして見る', '操作へ'];
  for (const slug of ['rc_plane', 'ar400']) {
    await page.goto(base + '/works/3d/' + slug);
    const action = page.getByRole('button', { name: visible, exact: true });
    await action.waitFor();
    assert.equal(await action.getAttribute('aria-label'), null);
    assert.ok(await action.getByText(visible, { exact: true }).isVisible());
    assert.equal(
      await action
        .getByText(hidden, { exact: true })
        .evaluate((el) => getComputedStyle(el).display),
      'none',
    );
  }
}

/** 通信を保留し、送信中のフォーカスと通知を結果画面の前に確認する。 */
async function checkContactFocus(page) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const focused = (selector) => page.locator(selector + ':focus').waitFor();
  await page.route('**/api/contact', (route) => route.abort());
  await page.goto(base + '/contact');
  // 開いた直後はフォーカスを動かさず、Tabでヘッダーから順に移れること。
  await page.keyboard.press('Tab');
  await focused('header a');
  await button('入力内容の確認').click();
  await focused('#contact-name[aria-invalid="true"]');
  await page.locator('#contact-name').fill('テスト');
  await page.locator('#contact-email').fill('visitor@example.invalid');
  await page.locator('#contact-message').fill('動作確認');
  await page.locator('#contact-consent').check();
  await button('入力内容の確認').click();
  await focused('main h1');
  const description = await page
    .locator('main h1')
    .getAttribute('aria-describedby');
  assert.equal(
    await page.locator('#' + description + '[aria-current="step"]').innerText(),
    '内容確認',
  );

  for (const [label, status, title] of [
    ['送信', 500, '送信エラー'],
    ['もう一度送信', 200, '送信完了'],
  ]) {
    const response = Promise.withResolvers();
    await page.route(
      '**/api/contact',
      async (route) => {
        await response.promise;
        await route.fulfill({ status, json: { autoReplySent: true } });
      },
      { times: 1 },
    );
    await button(label).click();
    try {
      await focused('[data-step="sending"] [role="group"]');
      const sending = page.getByRole('group', {
        name: '送信しています',
        exact: true,
      });
      assert.equal(
        await sending.evaluate((el) => el === document.activeElement),
        true,
      );
      assert.equal(
        await sending.getByRole('status').innerText(),
        'このままお待ちください。',
      );
    } finally {
      response.resolve();
    }
    await focused('#contact-result');
    assert.equal(await page.locator('#contact-result').innerText(), title);
  }
}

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
          [375, 667, 'reduce'],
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
      // 通信速度に左右されず、モデルを待つ間のリングを確認する。
      const { promise, resolve } = Promise.withResolvers();
      await page.route('**/Home_Passage.glb', async (route) => {
        await promise;
        await route.continue();
      });
      const loader = page.locator('main [data-loading-ring]');
      const menuRing = page.locator(
        'header button[aria-controls="site-menu"] svg',
      );
      try {
        const response = await page.goto(base, {
          waitUntil: 'domcontentloaded',
        });
        assert.equal(response.status(), 200);
        await page
          .getByRole('heading', { name: 'Symphony', level: 1 })
          .waitFor();
        assert.equal(await loader.getAttribute('data-background'), 'black');
        if (width < 768) {
          const state = await menuRing.evaluate((ring) => {
            const spinner = document.querySelector(
              'main [role="progressbar"] svg',
            );
            const style = getComputedStyle(ring);
            const time = (element) =>
              element.getAnimations()[0]?.currentTime ?? 0;
            return {
              filter: getComputedStyle(ring.parentElement).filter,
              tint: style.color,
              spinning: style.animationName !== 'none',
              synchronized:
                style.animation === getComputedStyle(spinner).animation &&
                Math.abs(time(ring) - time(spinner)) < 20,
            };
          });
          assert.deepEqual(state, {
            filter: 'none',
            tint: 'rgb(126, 245, 227)',
            spinning: reducedMotion !== 'reduce',
            synchronized: true,
          });
        }
      } finally {
        resolve();
      }
      // 画面を操作する前に、雨のレイヤーとは別の3Dシーンが起動すること。
      await page.locator('canvas[data-passage]').waitFor();
      await loader.waitFor({ state: 'detached' });
      if (width < 768)
        assert.equal(
          await menuRing.evaluate(
            (ring) => getComputedStyle(ring).animationName,
          ),
          'none',
        );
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
      if (reducedMotion === 'no-preference' && [390, 1280].includes(width)) {
        await checkTourAction(page, width);
        await checkContactFocus(page);
        assert.deepEqual(errors, []);
        console.info('3D作品の操作ボタンとContactのフォーカス OK', width);
      }
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
