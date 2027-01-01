'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readFileSync, existsSync, mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');

const localChrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const failures = [];
let browser, page;
before(async () => {
  browser = await chromium.launch({
    ...(existsSync(localChrome) ? { executablePath: localChrome } : {}),
    args: ['--disable-background-networking'],
  });
  page = await browser.newPage({ acceptDownloads: true });
  page.setDefaultTimeout(5000);
  page.on('pageerror', err => failures.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') failures.push(msg.text()); });
  await page.route(/^https?:/, route => {
    failures.push(route.request().url());
    return route.abort();
  });
});
after(async () => {
  await browser?.close();
  assert.deepEqual(failures, [], 'No page errors or network access');
});

async function visit(file) {
  await page.goto(pathToFileURL(resolve(file)).href);
  assert.deepEqual(failures, []);
}
// Space test clicks so fast CI runners don't hit Chromium's download burst limit.
let nextDownload = 0;
async function download(id, name) {
  const delay = nextDownload - performance.now();
  if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
  nextDownload = performance.now() + 180;
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#' + id)]);
  assert.equal(file.suggestedFilename(), name);
  return read(await file.path());
}
function run(file, source, executable, args = []) {
  const dir = mkdtempSync(resolve('preview/run-'));
  try {
    const path = join(dir, file);
    writeFileSync(path, source, { flag: 'wx' });
    return JSON.parse(execFileSync(executable, [path, ...args], { encoding: 'utf8', timeout: 90000 }));
  } finally { rmSync(dir, { recursive: true }); }
}
const click = (id, value) => page.click('#' + id + ' [value="' + value + '"]');
const screenshot = async id => {
  if (process.env.LAB_SCREENSHOTS) await page.screenshot({path: 'preview/' + id + '.png'});
};
async function fits(name) {
  for (const width of [320, 390, 550, 625, 740, 800, 972, 1140]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(() => {
      const bad = [...document.querySelectorAll('nav, .controls, .bar, .row, button, .totals, .presets, #scenario, .meter, .editor, .frame, #readme, #visual, .section-top')]
        .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.id || el.className || el.nodeName);
      if (document.documentElement.scrollWidth > innerWidth) bad.push('document');
      return bad;
    });
    assert.deepEqual(overflow, [], name + ' overflow at ' + width + ': ' + overflow.join(','));
    if (width === 390 || width === 1140) await screenshot(name + '-' + width);
  }
}
test('portable README: local artwork, layout, guide and lab navigation', async () => {
  await visit('preview/index.html');
  assert.equal(await page.isVisible('#readme'), true);
  assert.equal(await page.locator('#readme img').count(), 6);
  assert.ok(await page.locator('#readme img').evaluateAll(imgs =>
    imgs.every(el => el.src.startsWith('data:image') && el.complete && el.naturalWidth > 0)));
  await fits('guide');
  await page.click('#readme a[href="#get-started"]');
  await page.waitForURL(/#get-started$/);
  await page.click('#readme a[href="#explorer"]');
  await page.waitForSelector('#visual button');
  await page.click('#guide-tab');
  await page.waitForSelector('#readme');
  await page.click('#readme a[href="#gateway"]');
  await page.waitForSelector('#gateway[open]');
});
test('standalone lab: mobile layouts, source tabs and assigned port bounds', async () => {
  await visit('docs/index.html');
  assert.equal(await page.isVisible('#explorer'), true);
  await fits('lab');
  const first = await page.textContent('#source');
  assert.ok(first.length > 150);
  await click('code-switch', 'second');
  assert.notEqual(await page.textContent('#source'), first);
  assert.equal(await page.isVisible('#host'), false);
  await page.click('#gateway summary');
  assert.match(await page.textContent('#host'), /12001–12003/);
  await page.fill('#first', '65535');
  assert.match(await page.textContent('#host'), /valid range/);
  await page.fill('#first', '65533');
  assert.match(await page.textContent('#host'), /65533–65535/);
});

test('clipboard refusal selects the complete script for manual copying', async () => {
  await visit('preview/explorer.html');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.click('#copy');
  await page.waitForSelector('#selected');
  const value = await page.inputValue('#selected');
  assert.ok(value.length > 1800);
  assert.equal(await page.locator('#selected').evaluate(el => el.selectionEnd - el.selectionStart), value.length);
  assert.equal(value, await download('download', 'capacity.mjs'));
});

test('capacity responds to a fresh start, long job and invalid fields', async () => {
  await visit('preview/explorer.html');
  assert.match(await page.textContent('#summary'), /15 scheduled · 1 waiting/);
  await page.click('#now');
  assert.match(await page.textContent('#summary'), /16 scheduled/);
  await page.click('#long');
  assert.match(await page.textContent('#plan'), /No job fits/);
  await page.fill('#elapsed', '10');
  assert.ok(await page.isVisible('#error'));
  for (const id of ['copy', 'download', 'export']) assert.ok(await page.isDisabled('#' + id));
  await page.click('#reset');
  await page.click('.row:nth-child(2)');
  assert.match(await page.textContent('#reason'), /\+4, \+8/);
  assert.ok(await page.isHidden('#error'));
});

test('exported JSON matches runnable downloads across timing cases', async () => {
  await visit('preview/explorer.html');
  for (const config of [{}, {elapsed: 0}, {duration: 9}, {reserve: 0}, {horizon: 8}, {cycle: 30, duration: 12, ports: 2}, {cycle: 3, elapsed: 0, horizon: 240}]) {
    await page.click('#reset');
    for (const [k,v] of Object.entries(config)) await page.fill('#' + k, String(v));
    const data = JSON.parse(await download('export', 'capacity.json'));
    const code = await download('download', 'capacity.mjs');
    assert.deepEqual(run('capacity.mjs', code, process.execPath), data);
    for (const [k,v] of Object.entries(config)) assert.equal(data.input[k], v);
  }
});
