// Local Home-only visual regression check. No production services are needed.
// CHROME_PATH may point to an installed Chromium. Pass a directory to save frames.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = 'http://127.0.0.1:' + Number(process.env.PREVIEW_PORT || 17832);
const out = process.argv[2] && resolve(process.argv[2]);
if (out) await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 810 },
  });
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 400)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 400));
  });
  await page.route('**/*', (route) =>
    route
      .request()
      .url()
      .startsWith(base + '/')
      ? route.continue()
      : route.abort(),
  );
  const poster = process.argv.includes('--poster');
  const symphony = process.argv.includes('--symphony');
  if (symphony) {
    await page.route('**/api/getCurrentWeather', (route) =>
      route.fulfill({ status: 204 }),
    );
  }
  if (poster)
    await page.route('**/images/home-forest.jpg', (route) =>
      route.fulfill({ status: 204 }),
    );
  const first = '/?season=summer&time=evening&weather=few+clouds&debug=0';
  const record = out && process.argv.includes('--sequence');
  const startTime = new Date('2026-12-29T09:00:00Z');
  if (record) await page.clock.install({ time: startTime });
  if (record) {
    // Let the dev server finish compiling its image and weather endpoints
    // before capturing a sequence. A Fast Refresh remounts the WebGL canvas.
    await page.goto(base + first);
    await page.waitForSelector('canvas[data-passage]');
    await page.waitForLoadState('networkidle');
  }
  assert.equal((await page.goto(base + first)).status(), 200);
  // Only hide the dev server's floating diagnostics in the review stills.
  const ready = async () => {
    await page.waitForSelector('canvas[data-passage], canvas[data-through]');
    await page.addStyleTag({
      content: 'nextjs-portal {display: none !important}',
    });
    await page.evaluate(() => document.fonts.ready);
  };
  await ready();
  const at = async (s) => {
    await page.evaluate(
      (s) => window.scrollTo(0, Math.round(innerHeight * s)),
      s,
    );
    // Allow damped scroll and the short title transition to settle.
    await page.waitForTimeout(s === 0 ? 850 : 560);
    if (s < 1.2 || s >= 1.4) {
      const state =
        s < 1.2 ? '[data-passage]:not([data-through])' : '[data-through]';
      await page.waitForSelector('canvas' + state, { timeout: 2500 });
    }
    const ratio = await page.evaluate(() => scrollY / innerHeight);
    assert.ok(
      Math.abs(ratio - s) < 0.002,
      'Scroll stopped at ' + ratio + ' instead of ' + s,
    );
  };
  const save = async (name) => {
    if (out) await page.screenshot({ path: resolve(out, name + '.png') });
  };
  const through = () => page.locator('canvas[data-through]').count();
  // Compare the doorway shader to the room background at the centre line.
  const doorway = async () => {
    const { width, height } = page.viewportSize();
    const clip = { x: Math.floor(width / 2), y: 0, width: 1, height };
    const pixels = await sharp(await page.screenshot({ clip }))
      .removeAlpha()
      .raw()
      .toBuffer();
    const levels = [0.2, 0.5, 0.85].map((f) => {
      const i = Math.floor(height * f) * 3;
      return Array.from(pixels.subarray(i, i + 3));
    });
    const [upper, middle, lower] = levels;
    assert.ok(
      upper[2] > middle[2] + 12 &&
        middle[2] > lower[2] + 15 &&
        middle[2] > middle[0] + 10 &&
        middle[0] > middle[1],
      'Expected a violet-to-black doorway, got ' + levels,
    );
    return levels.flat();
  };
  const slider = async (label, value) => {
    const input = page.getByLabel(label, { exact: true });
    await input.fill(String(value), { timeout: 4000 });
    await input.press('Enter');
    await input.blur();
    await page.waitForTimeout(200);
  };
  const hideUI = () =>
    page.addStyleTag({
      content:
        'header, footer, figure, figure *, #works-cards {visibility:hidden !important}',
    });
  if (symphony) {
    // Render the actual Home camera and weather layers without page chrome.
    const folder = resolve(out, 'notes');
    await mkdir(folder, { recursive: true });
    for (const [name, season, time, weather, scroll] of [
      ['cover', 'winter', 'night', 'clear sky', 0.84],
      ['1', 'spring', 'lunch', 'few clouds', 0.23],
      ['2', 'autumn', 'evening', 'scattered clouds', 0],
      ['3', 'summer', 'lunch', 'moderate rain', 0.94],
      ['4', 'summer', 'night', 'few clouds', 0.12],
    ]) {
      await page.setViewportSize(
        name === 'cover'
          ? { width: 3240, height: 1080 }
          : { width: 1600, height: 1000 },
      );
      const query = new URLSearchParams({ season, time, weather, debug: '0' });
      await page.goto(base + '/?' + query);
      await ready();
      await hideUI();
      if (weather === 'moderate rain')
        await page.waitForSelector('[data-glass]');
      await at(scroll);
      await sharp(await page.screenshot())
        .webp({ quality: 90, effort: 6 })
        .toFile(resolve(folder, 'symphony-' + name + '.webp'));
    }
    assert.deepEqual(errors, []);
  } else if (poster) {
    await at(0);
    await hideUI();
    await page.screenshot({
      path: 'public/images/home-forest.jpg',
      quality: 93,
    });
    await page.screenshot({ path: resolve(out, 'forest.png') });
  } else if (process.argv.includes('--woodland')) {
    // Review the exported alternatives against the real Home materials and
    // camera. Never replace the site's GLB while comparing proposals.
    for (const name of ['meadow', 'valley', 'foothill']) {
      const assets = '**/models/gltf/{Home_Passage.glb,Home_Passage_shade.png}';
      const served = new Set();
      await page.route(assets, (route) => {
        const file = new URL(route.request().url()).pathname.split('/').pop();
        served.add(file);
        return route.fulfill({
          path: resolve(out, name, file),
          contentType: file.endsWith('.glb')
            ? 'model/gltf-binary'
            : 'image/png',
        });
      });
      for (const [label, query] of [
        ['day', 'season=spring&time=lunch&weather=few+clouds'],
        ...(process.argv.includes('--quick')
          ? []
          : [
              ['evening', 'season=summer&time=evening&weather=few+clouds'],
              ['rain', 'season=summer&time=lunch&weather=moderate+rain'],
            ]),
      ]) {
        served.clear();
        await page.goto(base + '/?debug=0&' + query);
        await ready();
        await at(0);
        assert.equal(served.size, 2);
        await save(name + '/' + label);
        if (label === 'day') {
          await at(0.8);
          await save(name + '/approach');
          await at(1.1);
          await save(name + '/door');
        }
      }
      await page.unroute(assets);
      console.info(name, 'OK');
    }
    assert.deepEqual(errors, []);
  } else if (process.argv.includes('--flow')) {
    await at(0);
    const layers = [
      ['clouds', { x: 180, y: 90, width: 350, height: 96 }],
      ['water', { x: 765, y: 552, width: 170, height: 65 }],
      ['mountain', { x: 560, y: 255, width: 235, height: 96 }],
    ];
    const clips = async () => {
      const frames = [];
      for (const [, clip] of layers)
        frames.push(await page.screenshot({ clip }));
      return frames;
    };
    const a = await clips();
    await page.waitForTimeout(1480);
    const b = await clips();
    layers.forEach(([key], i) =>
      assert.equal(a[i].equals(b[i]), key === 'mountain', key),
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(450);
    const c = await clips();
    await page.waitForTimeout(1000);
    const d = await clips();
    layers.forEach(([key], i) =>
      assert.ok(c[i].equals(d[i]), 'Reduced motion: ' + key),
    );
    assert.deepEqual(errors, []);
    console.info(
      'Water and clouds moved, terrain was stationary. Reduced motion froze both.',
    );
  } else if (process.argv.includes('--controls')) {
    // Run through the actual observation and control paths without a key or
    // an external request. Clearing each control must restore the observation.
    const data = {
      timezone: 32400,
      main: { humidity: 86 },
      wind: { speed: 5 },
      clouds: { all: 95 },
      weather: [{ main: 'Rain', description: 'moderate rain' }],
      rain: { '1h': 2.5 },
    };
    await page.route('**/api/getCurrentWeather', (route) =>
      route.fulfill({
        json: { success: true, data: { data, timePoint: 'lunch' } },
      }),
    );
    await page.goto(base + '/');
    await ready();
    const rain = page.locator('canvas[data-rain]');
    const rainVisible = async (value) =>
      page.waitForFunction(
        (v) =>
          document.querySelector('canvas[data-rain]')?.parentElement.style
            .opacity === v,
        value,
        { timeout: 6500 },
      );
    await rainVisible('1');
    assert.equal(await rain.getAttribute('data-wind'), '5');
    assert.equal(await rain.getAttribute('data-drops'), '625');
    await page
      .getByText('季節・時間・天候', { exact: true })
      .locator('..')
      .locator(':scope > :first-child')
      .click({ timeout: 5000 });
    const select = async (label) =>
      page
        .locator('select')
        .filter({ has: page.getByRole('option', { name: label, exact: true }) })
        .first()
        .selectOption({ label }, { timeout: 4000 });
    await select('秋');
    await select('夕方');
    await select('快晴');
    await rainVisible('0');
    await at(0);
    await save('controls-autumn');
    await select('雪');
    await select('冬');
    await select('昼');
    await at(0);
    await save('controls-snow');
    for (const selector of await page.locator('select').all())
      await selector.selectOption({ label: '自動' });
    await rainVisible('1');
    assert.deepEqual(errors, []);
    console.info(
      'Weather response, manual overrides and return to auto passed.',
    );
  } else if (process.argv.includes('--glass')) {
    await page.goto(
      base + '/?debug=rain&season=summer&time=lunch&weather=moderate+rain',
    );
    await ready();
    await at(0);
    const rain = page.locator('canvas[data-rain]');
    const isWet = async () => {
      const count = Number(await rain.getAttribute('data-beads'));
      return count > 0 && count <= 4200;
    };
    const occupied = () =>
      rain.evaluate((c) => {
        const { data } = c
          .getContext('2d')
          .getImageData(0, 0, c.width, c.height);
        let area = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] > 5) area++;
        return area;
      });
    assert.ok(await isWet());
    await save('rain-panel');
    const glassFilter = () =>
      rain.evaluate(
        (c) => getComputedStyle(c.parentElement, '::before').backdropFilter,
      );
    assert.match(await glassFilter(), /blur\(6px\)/);
    await slider('背景のぼかし（px）', 10);
    assert.match(await glassFilter(), /blur\(10px\)/);
    // Hide only the airborne streaks to measure drops on the glass.
    await slider('不透明度', 0);
    const area = await occupied();
    assert.ok(area > 100);
    // Only the glass layer is visible. Count pixels where the alpha
    // changed so that a frozen or a blank overlay cannot pass.
    const moving = await rain.evaluate(async (c) => {
      const read = () =>
        c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const a = read();
      await new Promise((resolve) => setTimeout(resolve, 650));
      const b = read();
      let changed = 0;
      for (let i = 3; i < a.length; i += 4)
        if (Math.abs(a[i] - b[i]) > 32) changed++;
      return changed;
    });
    assert.ok(moving > 250, 'Glass should move independently of rain streaks');
    await slider('水滴の大きさ（倍）', 1.8);
    assert.ok((await occupied()) > area * 1.5);
    const glass = page.getByText('画面の水滴', { exact: true });
    await glass.click({ timeout: 3500 });
    await page.waitForSelector('canvas[data-beads="0"]', { timeout: 3500 });
    await page.waitForTimeout(150);
    assert.equal(await occupied(), 0);
    assert.equal(await glassFilter(), 'none');
    await glass.click();
    await page.waitForTimeout(150);
    assert.ok(await isWet());
    await at(1.1);
    assert.ok(
      await rain.evaluate((c) => Number(getComputedStyle(c).opacity) < 0.3),
    );
    await at(1.48);
    assert.equal(await rain.getAttribute('data-beads'), '0');
    await at(0);
    assert.ok(await isWet());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await rain.waitFor({ state: 'detached', timeout: 3500 });
    assert.deepEqual(errors, []);
    console.info(
      'Glass drops, size, visibility, crossing and reduced motion passed.',
    );
  } else if (process.argv.includes('--clouds')) {
    await page.goto(
      base + '/?season=summer&time=lunch&weather=few+clouds&debug=lightning',
    );
    await ready();
    await at(0);
    // Exclude the animated r3f-perf graph in the upper left corner.
    const sky = () =>
      page.screenshot({ clip: { x: 325, y: 120, width: 178, height: 72 } });
    await slider('雲の速さ（倍）', 0);
    const before = await sky();
    await page.waitForTimeout(900);
    assert.ok(
      before.equals(await sky()),
      'Cloud speed 0 should freeze the shapes',
    );
    await slider('雲量（-1で自動）', 0);
    const empty = await sky();
    assert.ok(!empty.equals(before), 'Removing clouds must clear the sky');
    await slider('雲量（-1で自動）', 100);
    const full = await sky();
    assert.ok(!empty.equals(full), 'Heavy clouds must cover the sky');
    await slider('雲の速さ（倍）', 2);
    await page.waitForTimeout(600);
    assert.ok(!full.equals(await sky()), 'Changing speed should resume motion');
    assert.deepEqual(errors, []);
    console.info('Cloud amount and speed controls passed.');
  } else if (process.argv.includes('--lightning')) {
    await page.goto(
      base + '/?debug=lightning&season=summer&time=night&weather=moderate+rain',
    );
    await ready();
    await at(0);
    const canvas = page.locator('canvas[data-passage]');
    const flash = () =>
      canvas.evaluate((c) =>
        Number(c.parentElement.style.getPropertyValue('--flash')),
      );
    const trigger = page.getByRole('button', { name: '1回光らせる' });
    const mode = page
      .locator('select')
      .filter({ has: page.getByRole('option', { name: '連続テスト' }) });
    await save('lightning-panel');
    await slider('左右（%・-1で自動）', 25);
    await slider('余韻（秒）', 0.26);
    assert.equal(await flash(), 0);
    await trigger.click({ timeout: 4000 });
    await page.waitForFunction(
      () =>
        Number(
          document
            .querySelector('canvas[data-passage]')
            .parentElement.style.getPropertyValue('--flash'),
        ) > 0.05,
      null,
      { timeout: 2400 },
    );
    await save('lightning-preview');
    assert.equal(
      await canvas.evaluate((c) =>
        c.parentElement.style.getPropertyValue('--flash-x'),
      ),
      '25%',
    );
    await page
      .getByRole('button', { name: 'リセット', exact: true })
      .first()
      .click();
    await page.waitForTimeout(1500);
    assert.equal(await flash(), 0);
    await mode.selectOption({ label: '連続テスト' });
    await page.waitForFunction(
      () =>
        Number(
          document
            .querySelector('canvas[data-passage]')
            .parentElement.style.getPropertyValue('--flash'),
        ) > 0.05,
      null,
      { timeout: 4500 },
    );
    await mode.selectOption({ label: '停止' });
    await page.waitForTimeout(200);
    assert.equal(await flash(), 0);
    await mode.selectOption({ label: '自動' });
    await at(1.45);
    await trigger.click();
    await at(0);
    assert.equal(await flash(), 0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(300);
    await trigger.click();
    await page.waitForTimeout(150);
    assert.equal(await flash(), 0);
    assert.deepEqual(errors, []);
    console.info(
      'Single flash, automatic test, stop, doorway and reduced motion passed.',
    );
  } else if (process.argv.includes('--climates')) {
    for (const [season, time, weather] of [
      ['spring', 'lunch', 'clear sky'],
      ['summer', 'lunch', 'few clouds'],
      ['summer', 'lunch', 'clear sky'],
      ['summer', 'lunch', 'scattered clouds'],
      ['summer', 'lunch', 'broken clouds'],
      ['summer', 'lunch', 'overcast clouds'],
      ['summer', 'lunch', 'light intensity drizzle'],
      ['summer', 'lunch', 'moderate rain'],
      ['summer', 'lunch', 'very heavy rain'],
      ['summer', 'night', 'clear sky'],
      ['autumn', 'evening', 'clear sky'],
      ['autumn', 'lunch', 'clear sky'],
      ['winter', 'night', 'clear sky'],
      ['winter', 'lunch', 'snow'],
      ['spring', 'lunch', 'fog'],
      ['summer', 'evening', 'moderate rain'],
      ['autumn', 'night', 'thunderstorm'],
    ]) {
      const params = new URLSearchParams({ season, time, weather, debug: '0' });
      await page.goto(base + '/?' + params);
      await ready();
      await at(0);
      await save([season, time, weather.replaceAll(' ', '-')].join('-'));
      const rain = page.locator('canvas[data-rain]');
      if (weather === 'moderate rain' || weather === 'thunderstorm') {
        assert.equal(
          await rain.evaluate((c) => getComputedStyle(c.parentElement).opacity),
          '1',
        );
        await at(1.48);
        await page.waitForTimeout(450);
        assert.equal(
          await rain.evaluate((c) => getComputedStyle(c.parentElement).opacity),
          '0',
        );
      }
      console.info(season, time, weather, 'OK');
    }
    assert.deepEqual(errors, []);
  } else if (process.argv.includes('--perf')) {
    const waitForLoop = (mode) =>
      page.waitForSelector(`[data-frameloop="${mode}"]`, { timeout: 2500 });
    await page.goto(base + '/');
    await ready();
    await at(0);
    await page.waitForTimeout(1900);
    await save('perf-forest');
    // Stop in the CSS gradient before the camera reaches the last key.
    // A small reverse step must wake the scene without another wheel event.
    await at(1.3);
    await waitForLoop('demand');
    await at(1.1);
    await waitForLoop('always');
    await at(1.46);
    await waitForLoop('demand');
    await page.waitForTimeout(1000);
    await save('perf-through');
    for (let i = 0; i < 5; i++) {
      await at(1.1);
      await at(2.35);
    }
    await page.reload();
    await ready();
    await waitForLoop('demand');
    await at(0);
    await waitForLoop('always');
    await page.waitForTimeout(1500);
    await save('perf-return');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await waitForLoop('demand');
    await at(1.3);
    assert.equal(await through(), 1);
    await at(1.1);
    await waitForLoop('demand');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await waitForLoop('always');
    assert.deepEqual(errors, []);
    console.info('Captured r3f-perf. Five reverse crossings passed.');
  } else if (record) {
    // Optional deterministic strip of actual page frames, 25 fps. Keep the
    // browser's scroll damping, transition timing and Works entrance intact.
    const dir = resolve(out, 'frames');
    await mkdir(dir, { recursive: true });
    await page.clock.pauseAt(new Date(+startTime + 120000));
    await page.clock.runFor(1000);
    const canvas = page.locator('canvas[data-passage]');
    let crossed = false;
    for (let i = 0; i <= 268; i++) {
      const frame = Math.max(0, i - 20);
      const s =
        frame <= 140 ? frame / 100 : Math.min(2.3, 1.4 + (frame - 140) * 0.018);
      await page.evaluate(
        (v) => window.scrollTo(0, Math.round(innerHeight * v)),
        s,
      );
      await page.clock.runFor(40);
      assert.equal(
        await canvas.evaluateAll((nodes) => nodes[0]?.width),
        1440,
        'Canvas reset at ' + s,
      );
      const inside = Boolean(await through());
      if (crossed) assert.ok(inside, 'Forest returned at ' + s);
      crossed = inside;
      await page.screenshot({
        path: resolve(dir, String(i).padStart(3, '0') + '.jpg'),
        quality: 95,
      });
    }
    assert.ok(crossed);
    assert.deepEqual(errors, []);
    console.info('Captured the Home passage at 25 fps.');
  } else {
    for (const [width, height] of [
      [1440, 810],
      [1920, 1080],
      [2560, 1080],
      ...(process.argv.includes('--all-sizes')
        ? [
            [768, 1024],
            [390, 844],
            [844, 390],
          ]
        : []),
    ]) {
      await page.setViewportSize({ width, height });
      const stem = width + 'x' + height;
      await at(0);
      const heading = page.locator('#works-title');
      const start = (await heading.boundingBox()).y / height - 1;
      console.info(stem, 'Works entry', start.toFixed(3));
      assert.ok(start >= 1.4 && start <= 1.7);
      assert.equal(await through(), 0);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await save(stem + '-0');
      // The portrait camera fills the screen with the doorway earlier
      // (around 1.174 at 390×844). Sample the shader before the CSS handoff.
      const beforeCrossing = width < height ? 1.15 : 1.18;
      let ramp;
      for (const s of [0.55, 0.96, 1.1, beforeCrossing, 1.3]) {
        await at(s);
        assert.equal(await page.locator('h1').isVisible(), false);
        if (s < 1.3) assert.equal(await through(), 0);
        if (s === beforeCrossing) ramp = await doorway();
        if (s === 1.3) {
          const room = await doorway();
          assert.ok(
            room.every((level, i) => Math.abs(level - ramp[i]) <= 3),
            'Door and room gradient mismatch ' + ramp + ' vs ' + room,
          );
        }
        await save(stem + '-' + s);
      }
      await at(1.41);
      assert.equal(await through(), 1);
      if (width === 1440) {
        await save(stem + '-arrival');
        await page.reload();
        await ready();
        await page.waitForSelector('canvas[data-through]', { timeout: 3000 });
        await page.setViewportSize({ width: 1920, height });
        await page.waitForSelector('canvas[data-through]', { timeout: 3000 });
        await page.setViewportSize({ width, height });
        await at(1.8);
        await save(stem + '-entry');
        await at(2.3);
        await page.waitForTimeout(1200);
        await save(stem + '-works');
        assert.ok(await heading.isVisible());
        assert.equal(await page.locator('#works-cards > *').count(), 3);
        const tiles = await page.locator('#works-cards').boundingBox();
        assert.ok(
          tiles.y + tiles.height <= height,
          'All three projects fit below the heading',
        );
      }
      await at(1.1);
      assert.equal(await through(), 0);
      if (width === 1440) {
        await save(stem + '-return');
        await page.reload();
        await ready();
        await page.waitForTimeout(650);
        assert.ok(
          Math.abs((await page.evaluate(() => scrollY / innerHeight)) - 1.1) <
            0.002,
          'scroll restoration',
        );
        await save(stem + '-reload');
      }
    }
    await at(0);
    const skip = page.locator('a[href="#works-title"]');
    await skip.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(
      () => document.activeElement?.id === 'works-title',
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 810 });
    await at(1.1);
    await save('reduced-1.1');
    await at(1.46);
    assert.equal(await through(), 1);
    assert.deepEqual(errors, []);
    console.info(
      'Passage, reverse, intermediate reload, skip focus and console checks passed.',
    );
  }
} finally {
  await browser.close();
}
