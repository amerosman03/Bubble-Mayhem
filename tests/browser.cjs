// Run against npm start with Playwright available. No test hooks in the site.
const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { once } = require('node:events');
const { chromium, webkit, devices } = require('playwright');
let url = process.env.GAME_URL || 'http://127.0.0.1:3000/';
// Use the real Pages subdirectory. Missing assets must return 404, never a
// development server fallback that would hide root-relative references.
async function serveRelease() {
  const html = readFileSync('dist/index.html');
  const prefix = '/Bubble-Mayhem/';
  const server = createServer((req, res) => {
    if (req.url !== prefix) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port + prefix;
  return server;
}
const errors = [];
const watch = (page) => {
  page.setDefaultTimeout(12000);
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('request', (r) => {
    if (!r.url().startsWith(url) && !r.url().startsWith('data:')) errors.push(r.url());
  });
};
const action = (page, name) => page.locator('[data-act="' + name + '"]:visible').first();
const click = (page, name) => action(page, name).click();
const result = (page) => page.locator('[data-page="result"]').waitFor();
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('bubble-mayhem.v1')));
const point = (box, x, y) => ({ x: box.x + (x / 420) * box.width, y: box.y + (y / 698) * box.height });
const score = (page) =>
  page
    .locator('#score')
    .innerText()
    .then((s) => +s.replaceAll(',', ''));

async function desktop(browser) {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 860 },
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  watch(page);
  await page.clock.install();
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  assert(
    await page.evaluate(
      () =>
        [...document.images].every((i) => i.complete && i.naturalWidth > 0) &&
        [...document.fonts].every((f) => f.status === 'loaded'),
    ),
  );
  await click(page, 'settings');
  await page.locator('[data-key="symbols"]').click();
  await page.locator('[data-key="guide"]').click();
  await page.locator('[data-key="reduce"]').click();
  await page.locator('[data-act="back"]').last().click();
  await click(page, 'sound');
  await page.reload();
  assert.deepEqual((await saved(page)).settings, { sound: false, symbols: false, guide: false, reduce: true });
  await click(page, 'sound');
  await click(page, 'settings');
  for (const k of ['symbols', 'guide', 'reduce']) await page.locator('[data-key="' + k + '"]').click();
  await page.keyboard.press('Escape');
  await click(page, 'levels');
  assert.equal(await page.locator('.tile:disabled').count(), 29);
  await page.keyboard.press('Escape');

  // Predict the score from the exact angle the browser will receive.
  const { Game } = await import('../engine.js');
  const { choose } = await import('./playthrough.js');
  await page.evaluate(() => {
    Math.random = () => 0.57;
  });
  const g = new Game('classic', 1, () => 0.57);
  await click(page, 'classic');
  const rect = await page.locator('#game').boundingBox();
  while (!g.over && g.shots < 20) {
    const { swap, angle } = choose(g);
    if (swap) {
      await page.keyboard.press('Space');
      g.swap();
    }
    const length = Math.min(540, 173 / Math.abs(Math.tan(angle)));
    const pt = point(rect, 210 + length * Math.tan(angle), 632 - length);
    await page.mouse.click(pt.x, pt.y);
    const path = g.trace(angle);
    const e = g.resolve(path);
    if (e.points)
      await page.waitForFunction(
        (n) => +document.querySelector('#score').textContent.replaceAll(',', '') === n,
        g.score,
      );
    if (!g.over) await page.waitForSelector('#swap:enabled');
  }
  await result(page);
  assert.equal(g.over, 'won');
  assert.equal(await score(page), g.score);
  assert.equal(await page.locator('dialog .lit').count(), g.stars);
  await click(page, 'levels');
  await page.keyboard.press('Escape');
  await result(page);
  await click(page, 'copy');
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Bubble Mayhem · Classic\nLevel 1/);
  await click(page, 'advance');
  assert.equal(await page.locator('#progress').innerText(), 'Level 2');
  await page.keyboard.press('p');
  await click(page, 'settings');
  await page.keyboard.press('Escape');
  await click(page, 'resume');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#pressure i.lit');
  await page.keyboard.press('Escape');
  await click(page, 'home');
  await page.reload();
  assert.equal((await saved(page)).scores.classic, g.score);
  await click(page, 'levels');
  assert.equal(await page.locator('.tile:disabled').count(), 28);
  await page.keyboard.press('Escape');
  await click(page, 'achievements');
  assert((await page.locator('.earned').count()) >= 2);
  await page.keyboard.press('Escape');
  await click(page, 'records');
  assert.match(await page.locator('.record').first().innerText(), /2,160/);
  await page.keyboard.press('Escape');
  console.log(
    'Desktop: settings, mouse shots, bank scoring, keyboard swap, win, clipboard, level 2, saved progress OK',
  );
  // A one-color first wave makes a center shot a deterministic full clear.
  await page.evaluate(() => {
    Math.random = () => 0.57;
  });
  await click(page, 'time');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#swap:enabled');
  assert.equal(await score(page), 720);
  await page.clock.fastForward(9000);
  await click(page, 'pause');
  const remain = await page.locator('#progress').innerText();
  await page.clock.fastForward(65000);
  assert.equal(await page.locator('#progress').innerText(), remain);
  await click(page, 'resume');
  await page.clock.fastForward(112000);
  await result(page);
  assert.match(await page.locator('#heading').innerText(), /Time’s Up/);
  assert.equal((await saved(page)).scores.time, await score(page));
  await click(page, 'retry');
  assert.equal(await page.locator('#progress').innerText(), '2:00');
  await click(page, 'pause');
  await click(page, 'home');
  console.log('Time Attack: active seconds, pause, timeout and retry OK');
  // Restore a late-game profile and let the same column build up to the line.
  await page.evaluate(() => {
    const profile = JSON.parse(localStorage.getItem('bubble-mayhem.v1'));
    profile.stars = Array(28).fill(1);
    localStorage.setItem('bubble-mayhem.v1', JSON.stringify(profile));
  });
  await page.reload();
  await page.evaluate(() => {
    Math.random = () => 0.57;
  });
  await click(page, 'classic');
  assert.equal(await page.locator('#progress').innerText(), 'Level 29');
  const late = new Game('classic', 29, () => 0.57);
  while (!late.over && late.shots < 20) {
    late.resolve(late.trace(0));
    await page.keyboard.press('Enter');
    if (!late.over) {
      await page.waitForFunction(
        (n) => document.querySelectorAll('#pressure .lit').length === n,
        late.pressure,
      );
      await page.waitForSelector('#swap:enabled');
    }
  }
  await result(page);
  assert.equal(late.over, 'lost');
  assert.equal(await page.locator('#heading').innerText(), 'Game Over');
  assert.equal((await saved(page)).stars[28], 0);
  await click(page, 'retry');
  assert.equal(await page.locator('#progress').innerText(), 'Level 29');
  assert.equal(await score(page), 0);
  console.log('Classic: ceiling descent, danger line, loss and retry OK');
  await click(page, 'pause');
  await click(page, 'home');
  // Each of the first six levels starts its special bag with a different power.
  // Load each one via the actual queue, swap it in, then check the rendered score.
  const { POWERS } = await import('../engine.js');
  for (let level = 1; level <= 6; level++) {
    await click(page, 'levels');
    await page.locator('.tile[data-level="' + level + '"]').click();
    const model = new Game('classic', level, () => 0.57);
    while (!POWERS[model.next] && model.shots < 7) {
      await page.keyboard.press('Enter');
      model.resolve(model.trace(0));
      await page.waitForSelector('#swap:enabled');
    }
    model.swap();
    const ammo = model.current;
    await page.keyboard.press('Space');
    assert((await page.locator('#tip').textContent()).startsWith(POWERS[ammo][0]));
    await page.keyboard.press('Enter');
    model.resolve(model.trace(0));
    await page.waitForSelector('#swap:enabled');
    assert.equal(await score(page), model.score, ammo);
    assert((await saved(page)).used.includes(ammo));
    await click(page, 'pause');
    await click(page, 'home');
  }
  await page.reload();
  assert((await saved(page)).earned.includes('powers'));
  console.log('All six special shots, scores and persistent Full arsenal achievement OK');
  await page.close();
}

// Start each phone in a fresh context. Test the first interaction while the
// address bar is visible, as well as the full-height viewport used below.
async function menuLaunches(browser) {
  for (const phone of ['iPhone SE', 'iPhone 13', 'iPhone 14 Pro Max']) {
    const page = await browser.newPage(devices[phone]);
    watch(page);
    await page.goto(url);
    const help = page.getByRole('button', { name: 'How to Play', exact: true });
    const onTarget = await help.evaluate((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return document.elementFromPoint(x + width / 2, y + height / 2) === button;
    });
    assert(onTarget, phone + ' must expose the Help button at its center');
    await help.tap();
    await page.getByRole('heading', { name: 'How to Play' }).waitFor();
    await page.close();
  }
  console.log(browser.browserType().name() + ' first tap opens How to Play on all three iPhone profiles');
}

async function mobile(browser) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const client = browser.browserType() === chromium ? await page.context().newCDPSession(page) : null;
  const tap = async (name) => action(page, name).tap();
  watch(page);
  await page.goto(url);
  await tap('help');
  await tap('tutorial');
  const rect = await page.locator('#game').boundingBox();
  assert(rect.y > 0 && rect.y + rect.height < 844);
  const drag = async (points) => {
    if (!client) {
      // Playwright's native WebKit touch API supports taps only.
      const end = point(rect, ...points.at(-1));
      return page.touchscreen.tap(end.x, end.y);
    }
    for (let i = 0; i < points.length; i++)
      await client.send('Input.dispatchTouchEvent', {
        type: i ? 'touchMove' : 'touchStart',
        touchPoints: [point(rect, ...points[i])],
      });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  if (client) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(rect, 210, 260)] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    assert.equal(await page.locator('#swap:enabled').count(), 1);
  }
  await drag([
    [210, 632],
    [185, 410],
    [210, 280],
  ]);
  await page.getByText('Step 2', { exact: true }).waitFor();
  await page.waitForSelector('#swap:enabled');
  await tap('swap');
  await page.getByText('Step 3', { exact: true }).waitFor();
  await drag([
    [198, 500],
    [235, 340],
    [280, 190],
  ]);
  await result(page);
  assert.equal(await page.locator('#heading').innerText(), 'Ready to Pop!');
  assert.equal(await score(page), 265);
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  await tap('classic');
  await tap('pause');
  await tap('home');
  await page.evaluate(() => {
    Math.random = () => 0.24;
  });
  await tap('endless');
  const p = point(rect, 210, 260);
  await page.touchscreen.tap(p.x, p.y);
  await page.waitForSelector('#swap:enabled');
  assert.equal(await score(page), 720);
  assert.equal((await saved(page)).scores.endless, await score(page));
  await tap('pause');
  await tap('retry');
  assert.equal(await score(page), 0);
  assert.equal(await page.locator('#pressure .lit').count(), 0);
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [430, 932],
    [812, 375],
    [768, 1024],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height });
    // WebKit updates the JS viewport before relaying out fixed-position
    // elements. Measure the board only once the containing play area follows.
    await page.waitForFunction(
      ([width, height]) => {
        const arena = document.querySelector('#arena').getBoundingClientRect();
        return (
          innerWidth === width && innerHeight === height && arena.width === width && arena.height === height
        );
      },
      [width, height],
    );
    const rack = await page.locator('#rack').boundingBox(),
      game = await page.locator('#game').boundingBox();
    for (const key of ['x', 'y', 'width', 'height'])
      assert(Math.abs(rack[key] - game[key]) < 1, 'canvas alignment: ' + key);
    for (const selector of ['#game', '#swap', '#progress', '#score', '#arena [data-act=pause]']) {
      const r = await page.locator(selector).boundingBox();
      assert(
        r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height,
        selector + ' ' + width + '×' + height,
      );
    }
  }
  console.log(
    browser.browserType().name() +
      ' touch: tutorial, swap, drop, no scrolling, Endless retry, portrait and landscape fit OK',
  );
  await page.close();
}

async function check(browserType) {
  const executablePath =
    browserType === chromium
      ? process.env.CHROMIUM_PATH ||
        (!process.env.GITHUB_ACTIONS && existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
      : undefined;
  const browser = await browserType.launch({ executablePath });
  try {
    if (browserType === chromium) await desktop(browser);
    await menuLaunches(browser);
    await mobile(browser);
    assert.deepEqual(errors, []);
    console.log('No browser errors or external requests');
  } catch (e) {
    if (process.env.GITHUB_ACTIONS) {
      const message = e.message.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
      console.error(`::error file=tests/browser.cjs,title=${browserType.name()} browser check::${message}`);
    }
    for (const context of browser.contexts())
      for (const page of context.pages()) {
        console.error(await page.locator('body').innerText(), errors);
      }
    throw e;
  } finally {
    await browser.close();
  }
}
(async () => {
  const server = process.argv.includes('--pages') ? await serveRelease() : null;
  try {
    await check(chromium);
    if (process.env.TEST_WEBKIT === '1') await check(webkit);
  } finally {
    server?.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
