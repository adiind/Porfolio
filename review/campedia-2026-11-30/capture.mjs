import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const origin = process.argv[2] || 'http://127.0.0.1:4179';
const url = new URL('/review/campedia-2026-11-30/', origin);
const captureUrl = new URL('?capture', url);
const output = process.argv[3] || '/tmp/campedia-character-opening';
const shootMotion = process.argv.includes('--film');
const browser = await chromium.launch({ channel: 'chrome' });
await mkdir(output, { recursive: true });

function watch(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  return errors;
}

async function verifyWidth(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
}

async function seek(page, time, progress) {
  await page.evaluate(({ time, progress }) => window.museumPreview.seek(time, progress), { time, progress });
}

function shot(page, name) {
  return page.screenshot({ path: `${output}/${name}.png`, scale: 'css' });
}

try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const desktopErrors = watch(desktop);
  await desktop.goto(captureUrl.href);
  await desktop.locator('.masthead[data-ready]').waitFor();
  assert.equal(await desktop.locator('.letter').count(), 11);
  assert.equal(await desktop.locator('.cast-member').count(), 40);
  assert.equal(await desktop.locator('.cast-member img').evaluateAll((images) => images.every((image) => image.naturalWidth > 0)), true);

  await seek(desktop, 0.6, 0);
  assert.equal(await desktop.locator('.letter').evaluateAll((letters) => new Set(letters.map((letter) => letter.style.transform)).size > 5), true);
  await shot(desktop, 'letters');
  await seek(desktop, 2.6, 0);
  assert.equal(await desktop.locator('.cast-member').evaluateAll((figures) => figures.every((figure) => figure.style.visibility === 'visible')), true);
  await shot(desktop, 'cast');
  const beforeWalk = await desktop.locator('.cast-member').last().getAttribute('style');
  await seek(desktop, 3.2, 0.47);
  assert.notEqual(await desktop.locator('.cast-member').last().getAttribute('style'), beforeWalk);
  await shot(desktop, 'walk');
  await seek(desktop, 3.8, 0.68);
  assert.notEqual(await desktop.locator('.doorway').evaluate((door) => door.style.getPropertyValue('--door-turn')), '0deg');
  await shot(desktop, 'doors');
  await seek(desktop, 2.6, 0);
  assert.equal(await desktop.locator('.cast-member').last().getAttribute('style'), beforeWalk);
  await verifyWidth(desktop);

  if (shootMotion) {
    for (let index = 0; index <= 72; index++) {
      const time = index / 16;
      const progress = Math.min(1, Math.max(0, (time - 2.13) / 2.27));
      await seek(desktop, time, progress);
      await shot(desktop, `frame-${String(index).padStart(2, '0')}`);
    }
  }

  await desktop.goto(url.href);
  await desktop.getByRole('link', { name: 'Walk through' }).focus();
  await desktop.keyboard.press('Enter');
  await desktop.waitForURL((current) => current.hash === '#exhibits');
  assert.equal(await desktop.locator('#exhibits').evaluate((section) => document.activeElement === section), true);
  await shot(desktop, 'campedia');
  await desktop.getByRole('link', { name: 'Back to the entrance' }).click();
  await desktop.waitForURL((current) => current.hash === '#museum');
  assert.equal(await desktop.evaluate(() => scrollY), 0);
  assert.deepEqual(desktopErrors, []);

  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  });
  const phoneErrors = watch(phone);
  await phone.goto(captureUrl.href);
  await phone.locator('.masthead[data-ready]').waitFor();
  await seek(phone, 2.6, 0);
  await verifyWidth(phone);
  await shot(phone, 'phone-cast');
  await seek(phone, 3.7, 0.69);
  await shot(phone, 'phone-door');
  await seek(phone, 2.6, 0);
  await phone.getByRole('link', { name: 'Walk through' }).tap();
  await phone.waitForURL((current) => current.hash === '#exhibits');
  assert.equal(await phone.getByRole('heading', { name: 'Inside Campedia' }).isVisible(), true);
  await shot(phone, 'phone-campedia');
  assert.deepEqual(phoneErrors, []);

  const instant = await browser.newPage({ viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' });
  await instant.goto(new URL('#workshop', url).href);
  assert.equal(await instant.getByRole('heading', { name: 'Learning Fusion 360' }).isVisible(), true);
  await verifyWidth(instant);
  await instant.getByRole('link', { name: 'Back to the entrance' }).click();
  const link = instant.getByRole('link', { name: 'Walk through' });
  await link.focus();
  await instant.keyboard.press('Enter');
  await instant.waitForURL((current) => current.hash === '#exhibits');
  assert.equal(await instant.locator('#exhibits').evaluate((section) => document.activeElement === section), true);

  console.log('Passed: 40 decoded characters, 11 animated letters, reversible walk, door reveal, desktop keyboard, phone touch, exhibit links, return, reduced motion, no overflow or browser errors.');
} finally {
  await browser.close();
}
