#!/usr/bin/env node
/**
 * Parity test: proves that a refactor didn't change the game.
 *
 * It serves two copies of the game (for example the last release and your
 * working copy) and plays the same scripted session in each. Math.random is
 * seeded and time is faked, so both runs are fully deterministic. It then
 * compares the HUD readings and screenshots at several checkpoints.
 *
 * Usage:
 *   node tools/parity-test.js <baselineDir> <candidateDir> [outputDir]
 *
 * Needs Playwright with Chromium. If the CDN is unreachable (only for builds that still load it), set THREE_PATH
 * to a local three.min.js (r128), for example from `npm i three@0.128.0`.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const [baselineDir, candidateDir, outputDir = 'parity-output'] = process.argv.slice(2);
if (!baselineDir || !candidateDir) {
  console.error('Usage: node tools/parity-test.js <baselineDir> <candidateDir> [outputDir]');
  process.exit(2);
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

function serve(directory) {
  const server = http.createServer((request, response) => {
    const file = path.join(directory, decodeURIComponent(request.url.split('?')[0]));
    const target = file.endsWith('/') ? path.join(file, 'index.html') : file;
    fs.readFile(target, (error, data) => {
      if (error) {
        response.writeHead(404);
        response.end();
        return;
      }
      response.writeHead(200, { 'Content-Type': MIME[path.extname(target)] || 'application/octet-stream' });
      response.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, () => resolve(server)));
}

/** Runs in the page before any game code: seeds Math.random. */
function seedRandom() {
  let state = 123456789;
  Math.random = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Runs in the page: rounds performance.now() down to whole seconds. While a page
 * loads, a millisecond or two of fake time can slip by before the clock
 * pauses, depending on real load speed. The game reads performance.now()
 * once at start-up (frame times come from requestAnimationFrame), so
 * without rounding two identical builds can start a few ms
 * apart.
 */
function quantizePerformanceNow() {
  const fakeNow = performance.now.bind(performance);
  performance.now = () => Math.floor(fakeNow() / 1000) * 1000;
}

/** Reads the HUD. Selectors list old and new ids, so either version works. */
async function readHud(page) {
  return page.evaluate(() => {
    const text = (selector) => document.querySelector(selector)?.textContent ?? null;
    const healthBar = document.querySelector('#hp, #health-fill');
    return {
      score: text('#score'),
      wave: text('#wave'),
      enemiesLeft: text('#left, #enemies-left'),
      weapon: text('#weap, #weapon'),
      health: healthBar?.style.width ?? null,
      menuTitle: text('#overlay h1, #menu-title'),
      menuMessage: text('#msg, #menu-message'),
    };
  });
}

async function center(page, selector) {
  const box = await page.locator(selector).first().boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Plays the scripted session and records a checkpoint after each phase. */
async function playSession(browser, url, label) {
  // Phone-sized and touch-enabled, at 1× pixels so software rendering stays quick.
  const context = await browser.newContext({ ...devices['Pixel 7 landscape'], deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  if (process.env.THREE_PATH) {
    await page.route('**/three.min.js', (route) =>
      route.fulfill({ path: process.env.THREE_PATH, contentType: 'text/javascript' }));
  }
  // Freeze time: it only moves when the script calls run(ms).
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  // Registered after the clock so they wrap its fake functions.
  await page.addInitScript(seedRandom);
  await page.addInitScript(quantizePerformanceNow);
  await page.goto(url);
  await page.waitForLoadState('load');
  // Module scripts may still be evaluating; let them settle before starting time.
  await page.waitForFunction(() => document.querySelector('canvas:not(#radar)') !== null);

  const cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  // After advancing time, wait for the page to finish the frames it owes, so
  // input never lands in the middle of a frame (that made runs differ).
  const run = async (ms) => {
    await page.clock.runFor(ms);
    await page.evaluate(() => 0);
  };
  const checkpoints = [];
  const checkpoint = async (name) => {
    const shot = path.join(outputDir, `${label}-${name}.png`);
    await page.screenshot({ path: shot });
    checkpoints.push({ name, hud: await readHud(page), shot });
  };

  await run(1500);
  await checkpoint('1-menu');

  await page.locator('#play, #play-button').first().click();
  await run(500);
  const fire = await center(page, '#rstick, #fire-stick');
  const move = await center(page, '#lstick, #move-stick');
  const swap = await center(page, '#swap, #swap-button');
  const viewport = page.viewportSize();
  const look = { x: viewport.width * 0.5, y: viewport.height * 0.3 };

  // Walk forward, fire, and sweep the view to the right.
  await touch('touchStart', [{ ...fire, id: 1 }, { ...move, id: 2 }, { ...look, id: 3 }]);
  for (let i = 0; i < 60; i++) {
    await touch('touchMove', [
      { x: fire.x - 10, y: fire.y - 30, id: 1 },
      { x: move.x, y: move.y - 55, id: 2 },
      { x: look.x + i * 4, y: look.y + Math.sin(i / 6) * 20, id: 3 },
    ]);
    await run(50);
  }
  await checkpoint('2-firing');
  await touch('touchEnd', []);
  if (process.env.PARITY_QUICK) {
    await context.close();
    return { checkpoints, errors };
  }

  // Swap to the shotgun and fire it while turning left.
  await touch('touchStart', [{ ...swap, id: 4 }]);
  await touch('touchEnd', []);
  await run(600);
  await touch('touchStart', [{ ...fire, id: 1 }, { ...look, id: 3 }]);
  for (let i = 0; i < 40; i++) {
    await touch('touchMove', [{ x: fire.x + 20, y: fire.y, id: 1 }, { x: look.x - i * 6, y: look.y + i, id: 3 }]);
    await run(60);
  }
  await checkpoint('3-shotgun');
  await touch('touchEnd', []);

  // Reload and jump from the keyboard while walking.
  await page.keyboard.press('KeyR');
  await page.keyboard.press('Space');
  await touch('touchStart', [{ ...move, id: 2 }]);
  for (let i = 0; i < 30; i++) {
    await touch('touchMove', [{ x: move.x + 40, y: move.y - 40, id: 2 }]);
    await run(100);
  }
  await touch('touchEnd', []);
  await checkpoint('4-reload-jump');

  // A long fight: fire while sweeping all the way around, again and again.
  await touch('touchStart', [{ ...fire, id: 1 }, { ...look, id: 3 }]);
  for (let i = 0; i < 300; i++) {
    const x = look.x + Math.sin(i / 25) * 300;
    await touch('touchMove', [{ x: fire.x, y: fire.y - 25, id: 1 }, { x, y: look.y + Math.cos(i / 40) * 40, id: 3 }]);
    await run(100);
  }
  await touch('touchEnd', []);
  await checkpoint('5-long-fight');

  // Stand still and let the enemies come.
  await run(20000);
  await checkpoint('6-idle');

  await context.close();
  return { checkpoints, errors };
}

/** Number of differing pixels between two PNGs (compared in a browser canvas). */
async function pixelDifference(browser, fileA, fileB) {
  const page = await browser.newPage();
  const toUrl = (file) => 'data:image/png;base64,' + fs.readFileSync(file).toString('base64');
  const count = await page.evaluate(async ([a, b]) => {
    const load = (src) => new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.src = src;
    });
    const [imageA, imageB] = await Promise.all([load(a), load(b)]);
    const pixels = (image) => {
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height).data;
    };
    const dataA = pixels(imageA);
    const dataB = pixels(imageB);
    if (dataA.length !== dataB.length) return -1;
    let different = 0;
    for (let i = 0; i < dataA.length; i += 4) {
      if (dataA[i] !== dataB[i] || dataA[i + 1] !== dataB[i + 1] || dataA[i + 2] !== dataB[i + 2]) different++;
    }
    return different;
  }, [toUrl(fileA), toUrl(fileB)]);
  await page.close();
  return count;
}

(async () => {
  fs.mkdirSync(outputDir, { recursive: true });
  const servers = await Promise.all([serve(baselineDir), serve(candidateDir)]);
  const urls = servers.map((server) => `http://127.0.0.1:${server.address().port}/index.html`);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--ignore-gpu-blocklist'] });

  // One after the other: two pages rendering at once can disturb each other's timing.
  const baseline = await playSession(browser, urls[0], 'baseline');
  const candidate = await playSession(browser, urls[1], 'candidate');

  let failed = baseline.errors.length > 0 || candidate.errors.length > 0;
  if (baseline.errors.length) console.log('Baseline page errors:', baseline.errors);
  if (candidate.errors.length) console.log('Candidate page errors:', candidate.errors);

  for (let i = 0; i < baseline.checkpoints.length; i++) {
    const a = baseline.checkpoints[i];
    const b = candidate.checkpoints[i];
    const hudMatches = JSON.stringify(a.hud) === JSON.stringify(b.hud);
    const pixels = await pixelDifference(browser, a.shot, b.shot);
    const status = hudMatches && pixels === 0 ? 'same' : 'DIFFERENT';
    if (status !== 'same') failed = true;
    console.log(`${a.name.padEnd(16)} ${status.padEnd(10)} differing pixels: ${pixels}`);
    console.log(`  HUD: ${JSON.stringify(a.hud)}`);
    if (!hudMatches) console.log(`  vs:  ${JSON.stringify(b.hud)}`);
  }

  await browser.close();
  servers.forEach((server) => server.close());
  console.log(failed ? '\nParity FAILED' : '\nParity OK: identical HUD and pixels at every checkpoint');
  process.exit(failed ? 1 : 0);
})();
