// Live check (2026-11-28): the checks every deploy must pass, run against the real site after it is served.
//   node scripts/perf/live-check.mjs [base] [--wait-for <commit sha>]
// base defaults to https://adidesign.org. --wait-for polls the base's /build.txt (written by the build, vite.config.ts
// buildStamp) until it names that commit, so the check tests the new build, not the one before it. Exits 1 on any failure
// and prints one line per check.
//
// Budgets are deterministic on purpose (bytes, errors, missing files, overflow, blank screens): CI renders without a
// graphics card, so milliseconds there mean nothing. Time budgets live in the local speed kit (probe.mjs, ab.sh, medians).
// Raise a budget only on purpose, in the same commit as the change that needs it, and say why in HISTORY.md.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const base = (args[0] && !args[0].startsWith('--') ? args[0] : 'https://adidesign.org').replace(/\/$/, '');
const waitFor = args.includes('--wait-for') ? args[args.indexOf('--wait-for') + 1] : null;

const BUDGET = {
  homeFirst12sKB: 8500,      // 2026-11-28 live: 7.4 MB in the first 12 s with no click
  phoneHomeKB: 1200,         // 2026-11-28 live: 0.57 MB
  lightWithinMs: 30000,      // generous: CI draws in software
  minShotKB: 25,             // a blank or one-colour screen compresses to under 15 KB; the sparest real page (a dark one) is 38
};

// the things on the mat that open in place, by the start of their button's words (each has a real <button> for keyboards)
// (every book is added from the home's own buttons, "<title>, a flip book in the stack" (it was "tray"), so new books are covered)
const MAT_OBJECTS = ['Zomato', 'Snapdeal', 'Self', 'Presentations', 'Résumé'];
// every page address the site has (scripts/share/routes.generated.json, written by the build), plus the two sub-apps,
// opened cold at a laptop width and a phone width
const ROUTES = JSON.parse(readFileSync(new URL('../share/routes.generated.json', import.meta.url), 'utf8')).pages.map((r) => r.path);
const PAGES = [...ROUTES.filter((r) => r !== '/' && r !== '/mat'), '/work/bot', '/work/sound-youve-been-wearing', '/work/wildcat-roam', '/work/muse/'];
// warnings that mean something drew wrong (a picture the graphics card refused, a texture that failed)
// (narrow on purpose: CI's software renderer prints harmless WebGL notices, such as the software fallback, that must not fail)
const BAD_WARNING = /INVALID_(VALUE|OPERATION|ENUM)|GL_INVALID|bad image data|CONTEXT_LOST/i;
// known and harmless: the old case-study shell still loads Tailwind from its CDN
const IGNORE = /cdn\.tailwindcss\.com should not be used in production/;

// The site's owner can let this check through his own Cloudflare rules: a rule there that skips its challenges for
// requests carrying this header, with the same value stored as the repository's LIVE_CHECK_TOKEN secret. Sent only to the
// site itself, never to another host, and never printed. Without the secret nothing is sent.
const TOKEN = process.env.LIVE_CHECK_TOKEN || '';
const results = [];
const books = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };

async function waitForBuild() {
  const until = Date.now() + 15 * 60 * 1000;
  while (Date.now() < until) {
    try { const stamp = await (await fetch(`${base}/build.txt?live-check=${Date.now()}`, { cache: 'no-store' })).text(); if (stamp.trim() === waitFor) return true; } catch {}
    await new Promise((r) => setTimeout(r, 20000));
  }
  return false;
}

/** A fresh browser context; with LIVE_CHECK_TOKEN, every request to the site itself carries it (see TOKEN). */
async function openContext(browser, options) {
  const context = await browser.newContext(options);
  if (TOKEN) await context.route(`${base}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-live-check': TOKEN } }));
  return context;
}

/**
 * Before anything else: is this browser let in at all? Cloudflare may answer a browser it takes for a bot with a challenge
 * page (403, "Just a moment..."), and then every check after it fails for a reason that is not the site. Said once, here,
 * with what Cloudflare itself says about it, so the log names the cause.
 */
async function door(browser) {
  const context = await openContext(browser, { viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  let answer = null;
  try {
    const response = await page.goto(`${base}/`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const headers = response ? response.headers() : {};
    await page.waitForTimeout(1500);
    answer = {
      status: response ? response.status() : 0, mitigated: headers['cf-mitigated'] || '', server: headers.server || '',
      title: (await page.title().catch(() => '')).slice(0, 60),
      kind: await page.evaluate(() => (window._cf_chl_opt && (window._cf_chl_opt.cType || 'unnamed')) || '').catch(() => ''),
      agent: (await page.evaluate(() => navigator.userAgent).catch(() => '')).replace(/^.*?((Headless)?Chrome\/[\d.]+).*$/, '$1'),
    };
  } catch (e) { answer = { status: 0, mitigated: '', server: '', title: '', kind: '', agent: '', error: e.message.slice(0, 100) }; }
  await context.close();
  const challenged = answer.status === 403 || answer.status === 503 || Boolean(answer.mitigated) || Boolean(answer.kind);
  check('the site lets this check\'s desktop browser in (no Cloudflare challenge)', !challenged && !answer.error,
    answer.error ? answer.error : challenged
      ? `Cloudflare answered ${answer.status}${answer.mitigated ? `, cf-mitigated: ${answer.mitigated}` : ''}${answer.kind ? `, challenge type: ${answer.kind}` : ''}, page "${answer.title}", browser ${answer.agent}, token ${TOKEN ? 'sent' : 'not set'}. The failures below are this, not the site: see AGENTS.md, "Live check and Cloudflare"`
      : `${answer.status}, ${answer.agent}`);
}

function watch(page) {
  const seen = { errors: [], warnings: [], bad: [], bytes: 0 };
  page.on('pageerror', (e) => seen.errors.push(e.message.slice(0, 160)));
  page.on('console', (m) => {
    const text = m.text(); if (IGNORE.test(text) || /\/favicon\.ico$/.test(m.location().url || '')) return;
    if (m.type() === 'error') seen.errors.push(`${text.slice(0, 120)}${/Failed to load resource/.test(text) ? ` ${m.location().url}` : ''}`);
    else if (m.type() === 'warning' && BAD_WARNING.test(text)) seen.warnings.push(text.slice(0, 160));
  });
  page.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).origin === new URL(base).origin) seen.bad.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  return seen;
}

async function bytesSoFar(cdpBytes) { return Math.round([...cdpBytes.values()].reduce((s, n) => s + n, 0) / 1024); }

// on CI: Playwright's own Chromium, drawing in software; on this Mac: the speed kit's Chrome with the real graphics card
const browser = process.env.CI
  ? await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
  : await (await import('./launch.mjs')).launch();
try {
  if (waitFor) {
    const served = await waitForBuild();
    check(`live site serves commit ${waitFor.slice(0, 8)} (its /build.txt)`, served, served ? '' : 'not within 15 min: the deploy failed, or the build wrote no commit');
    if (!served) { await browser.close(); process.exit(1); }
  }

  await door(browser);

  // 1. the 3D home, cold, at a laptop size
  {
    const context = await openContext(browser, { viewport: { width: 1440, height: 900 } });
    const page = await context.newPage(); const seen = watch(page);
    const cdp = await context.newCDPSession(page); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    const bytes = new Map(); cdp.on('Network.loadingFinished', (e) => bytes.set(e.requestId, e.encodedDataLength));
    const t0 = Date.now();
    await page.goto(`${base}/`, { waitUntil: 'commit' });
    let lit = null;
    try { await page.waitForSelector('.fb-root[data-lit="true"]', { timeout: BUDGET.lightWithinMs }); lit = Date.now() - t0; } catch {}
    check('home: the mat lights up', lit !== null, lit !== null ? `${lit} ms here` : `not within ${BUDGET.lightWithinMs} ms`);
    await page.waitForTimeout(Math.max(0, 12000 - (Date.now() - t0)));
    const first12 = await bytesSoFar(bytes);
    check('home: bytes in the first 12 s, no click', first12 <= BUDGET.homeFirst12sKB, `${first12} KB, budget ${BUDGET.homeFirst12sKB}`);
    books.push(...await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => (b.textContent || '').trim())
      .filter((t) => /, a flip book\b/.test(t)).map((t) => t.split(/, a flip book\b/)[0])));
    check('home: books found on the mat', books.length > 0, books.join(', '));
    const shot = await page.screenshot({ type: 'jpeg', quality: 70 });
    check('home: screen is drawn, not blank', shot.length / 1024 >= BUDGET.minShotKB, `${Math.round(shot.length / 1024)} KB shot`);
    check('home: no page errors', seen.errors.length === 0, seen.errors.slice(0, 2).join(' | '));
    check('home: no drawing (WebGL) warnings', seen.warnings.length === 0, seen.warnings.slice(0, 2).join(' | '));
    check('home: no missing files', seen.bad.length === 0, seen.bad.slice(0, 3).join(', '));
    await context.close();
  }

  // 2. every place the mat opens, cold
  for (const name of [...MAT_OBJECTS, ...books]) {
    const context = await openContext(browser, { viewport: { width: 1440, height: 900 } });
    const page = await context.newPage(); const seen = watch(page);
    await page.goto(`${base}/`, { waitUntil: 'commit' });
    let opened = false;
    try {
      await page.waitForSelector('.fb-root[data-lit="true"]', { timeout: BUDGET.lightWithinMs });
      await page.waitForTimeout(2500);
      const before = page.url();
      await page.evaluate((prefix) => { const b = [...document.querySelectorAll('button')].find((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().startsWith(prefix)); if (!b) throw new Error(`no button for ${prefix}`); b.click(); }, name);
      await page.waitForTimeout(5000);
      opened = page.url() !== before;
    } catch (e) { seen.errors.push(e.message.slice(0, 120)); }
    const shot = await page.screenshot({ type: 'jpeg', quality: 70 });
    const fails = [...seen.errors, ...seen.warnings, ...seen.bad];
    check(`mat: ${name} opens, drawn, no errors or missing files`, opened && fails.length === 0 && shot.length / 1024 >= BUDGET.minShotKB,
      !opened ? 'did not open' : fails.length ? fails.slice(0, 2).join(' | ') : `${Math.round(shot.length / 1024)} KB shot`);
    await context.close();
  }

  for (const [path, width] of PAGES.flatMap((p) => [[p, 1440], [p, 390]])) {
    const phone = width < 768;
    const context = await openContext(browser, phone
      ? { viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }
      : { viewport: { width, height: 900 } });
    const page = await context.newPage(); const seen = watch(page);
    await page.goto(`${base}${path}`, { waitUntil: 'load', timeout: 60000 }).catch((e) => seen.errors.push(`load: ${e.message.slice(0, 80)}`));
    await page.waitForTimeout(4000);
    const shot = await page.screenshot({ type: 'jpeg', quality: 70 });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => 0);
    if (wide > 0) seen.errors.push(`${wide} px sideways scroll`);
    // words a broken value prints where a fact should be
    const broken = await page.evaluate(() => (document.body.innerText.match(/Invalid Date|\bundefined\b|\bNaN\b|\[object Object\]/) || [])[0]).catch(() => null);
    if (broken) seen.errors.push(`page says "${broken}"`);
    const fails = [...seen.errors, ...seen.warnings, ...seen.bad];
    check(`${path} at ${width}: opens, drawn, no errors or missing files`, fails.length === 0 && shot.length / 1024 >= BUDGET.minShotKB,
      fails.length ? fails.slice(0, 2).join(' | ') : `${Math.round(shot.length / 1024)} KB shot`);
    await context.close();
  }

  // 3. the phone home, scrolled top to bottom
  for (const width of [360, 390]) {
    const context = await openContext(browser, { viewport: { width, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
    const page = await context.newPage(); const seen = watch(page);
    const cdp = await context.newCDPSession(page); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    const bytes = new Map(); cdp.on('Network.loadingFinished', (e) => bytes.set(e.requestId, e.encodedDataLength));
    await page.goto(`${base}/`, { waitUntil: 'load' });
    const landed = new URL(page.url()).pathname;
    const kb = await bytesSoFar(bytes);
    let widest = 0;
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 600) {
      await page.evaluate((top) => window.scrollTo(0, top), y); await page.waitForTimeout(200);
      widest = Math.max(widest, await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
    }
    check(`phone ${width}: lands on the flat home`, landed.startsWith('/home-flat'), landed);
    check(`phone ${width}: first load bytes`, kb <= BUDGET.phoneHomeKB, `${kb} KB, budget ${BUDGET.phoneHomeKB}`);
    check(`phone ${width}: no sideways scroll anywhere`, widest <= 0, widest > 0 ? `${widest} px too wide` : '');
    check(`phone ${width}: no errors or missing files`, seen.errors.length + seen.bad.length === 0, [...seen.errors, ...seen.bad].slice(0, 2).join(' | '));
    await context.close();
  }
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
