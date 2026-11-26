// Smoke test of the built page in headless Chromium.
const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');

const URL = 'file://' + path.resolve(__dirname, '../dist/vocab-header.html');
const SHOTS = process.env.SHOTS;

async function run() {
  // Case 1: keyboard play, then summary.
  let browser = await chromium.launch();
  let page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL);
  if (SHOTS) await page.screenshot({ path: SHOTS + '/1-title.png' });
  await page.click('#btn-start');
  assert.strictEqual(await page.locator('.topic-card').count(), 9);
  if (SHOTS) await page.screenshot({ path: SHOTS + '/2-topics.png' });
  await page.click('.topic-card:has-text("Sports")');
  await page.click('#btn-play-keys');
  assert.ok(await page.isVisible('#game-canvas'));
  await page.keyboard.down('a');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(1500);
  await page.keyboard.up('a');
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(1500);
  if (SHOTS) await page.screenshot({ path: SHOTS + '/3-game.png' });
  const g = await page.evaluate(() => ({ q: VH.game.questions.length, topics: [...new Set(VH.game.questions.map(q => q.topic))] }));
  assert.strictEqual(g.q, 10);
  assert.deepStrictEqual(g.topics, ['Sports']);

  // Force a correct hit for team A and a wrong hit for team B, then end the round.
  await page.evaluate(() => {
    const G = VH.game;
    const a = G.teams[0].balls.find(b => b.correct);
    VH.hit(G, 0, a.x, a.y);
    const b = G.teams[1].balls.find(x => !x.correct);
    VH.hit(G, 1, b.x, b.y);
    VH.endRound();
  });
  assert.ok(await page.isVisible('#screen-summary'));
  assert.strictEqual(await page.textContent('#sum-winner'), 'Team A wins! 🏆');
  const cards = await page.locator('.word-card').count();
  assert.ok(cards >= 2, 'expected word cards, got ' + cards);
  assert.ok((await page.textContent('.word-card .example')).length > 10);
  assert.strictEqual(await page.locator('.tag:has-text("Team B missed")').count(), 1);
  if (SHOTS) await page.screenshot({ path: SHOTS + '/4-summary.png', fullPage: true });
  await page.click('#btn-again');
  assert.ok(await page.isVisible('#game-canvas'));
  assert.deepStrictEqual(errors, []);
  await browser.close();

  // Case 2: no camera available -> error message and keyboard button.
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(URL);
  await page.click('#btn-start');
  await page.click('.topic-card:has-text("Food")');
  await page.waitForSelector('#check-msg.error', { timeout: 10000 });
  assert.match(await page.textContent('#check-msg'), /keyboard/);
  assert.ok(await page.isVisible('#btn-play-keys'));
  assert.ok(await page.isDisabled('#btn-play-cam'));
  await browser.close();

  // Case 3: fake camera. Face tracking loads (needs network) and the check screen runs without errors.
  // In the sandbox the CDN is blocked: serve the same package version from node_modules, and send the model through the proxy.
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  browser = await chromium.launch({ proxy, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--ignore-certificate-errors'] });
  page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const fs = require('fs');
  const pkg = path.resolve(__dirname, '../node_modules/@mediapipe/tasks-vision');
  if (fs.existsSync(pkg)) {
    await page.route('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/**', route => {
      const rel = new globalThis.URL(route.request().url()).pathname.split('@0.10.14/')[1];
      const type = rel.endsWith('.wasm') ? 'application/wasm' : 'text/javascript';
      route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': type }, body: fs.readFileSync(path.join(pkg, rel)) });
    });
  }
  const errs3 = [];
  page.on('pageerror', e => errs3.push(e.message));
  await page.goto(URL);
  await page.click('#btn-start');
  // Leave for a keyboard game before tracking finishes loading: the camera check must not start in the background.
  await page.click('.topic-card:has-text("Animals")');
  await page.click('#btn-play-keys');
  await page.waitForFunction(() => VH.tracking.isReady(), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  assert.strictEqual(await page.evaluate(() => !!VH.checkRunning), false, 'camera check loop must not run during a keyboard game');
  assert.ok(await page.isVisible('#game-canvas'));
  await page.evaluate(() => VH.endRound());
  await page.click('#btn-topics');
  await page.click('.topic-card:has-text("Mixed")');
  await page.waitForFunction(() => VH.tracking.isReady() || document.querySelector('#check-msg.error'), null, { timeout: 60000 });
  assert.strictEqual(await page.evaluate(() => !!VH.checkRunning), true);
  const state = await page.evaluate(() => ({ ready: VH.tracking.isReady(), msg: document.getElementById('check-msg').textContent }));
  console.log('camera case:', state);
  assert.ok(state.ready, 'face tracking should load: ' + state.msg);
  await page.waitForTimeout(1000);
  assert.deepStrictEqual(errs3, []);
  await browser.close();

  console.log('SMOKE PASS');
}

run().catch(e => { console.error('SMOKE FAIL', e); process.exit(1); });
