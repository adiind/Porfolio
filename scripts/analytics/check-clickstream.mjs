// Does every page send its events? Runs the real PostHog program through the site's own proxy; uploads are caught here,
// so nothing reaches PostHog.
//   npx wrangler dev --port 4791 --ip 127.0.0.1 --var POSTHOG_KEY:phc_localtest
//   node scripts/analytics/check-clickstream.mjs http://127.0.0.1:4791
import { gunzipSync } from 'node:zlib';
import { launch } from '../perf/launch.mjs';

const base = (process.argv[2] || 'http://127.0.0.1:4791').replace(/\/$/, '');
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' };
const WIDE = { viewport: { width: 1440, height: 900 }, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' };
let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };

function decode(request) {
  const raw = request.postDataBuffer(); if (!raw) return [];
  let text = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw).toString() : raw.toString();
  if (text.startsWith('data=')) text = Buffer.from(decodeURIComponent(text.slice(5)), 'base64').toString();
  try { const j = JSON.parse(text); return Array.isArray(j) ? j : j.batch || [j]; } catch { return []; }
}
const browser = await launch();
/** Opens one page, catches what it would send, runs `act`, returns the events. */
async function visit(path, options, act, { debug = true, init } = {}) {
  const context = await browser.newContext(options); if (init) await context.addInitScript(init);
  // posthog-js refuses automated browsers; this check is one on purpose
  if (debug) await context.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  const got = { events: [], calls: 0, errors: [], replay: 0 };
  await context.route('**/_m/**', async (route) => {
    const r = route.request(), p = new URL(r.url()).pathname; got.calls++;
    if (r.method() === 'GET' && /\/(static|cfg)/.test(p)) return route.continue();
    if (/\/array\//.test(p)) return route.fulfill({ status: 200, contentType: p.endsWith('.js') ? 'application/javascript' : 'application/json', body: p.endsWith('.js') ? '' : '{}' });
    if (/\/(flags|decide)/.test(p)) return route.fulfill({ json: { featureFlags: {}, sessionRecording: { endpoint: '/s/', recorderVersion: 'v2' }, supportedCompression: ['gzip-js'], autocapture_opt_out: false } });
    if (/\/s\/?$/.test(p)) got.replay++;
    else got.events.push(...decode(r));
    return route.fulfill({ json: { status: 1 } });
  });
  const page = await context.newPage(); page.on('pageerror', (e) => got.errors.push(e.message.slice(0, 140)));
  await page.goto(`${base}${path}${debug ? `${path.includes('?') ? '&' : '?'}ph_debug=1` : ''}`, { waitUntil: 'load', referer: 'https://www.linkedin.com/' });
  if (debug) await page.waitForFunction(() => window.posthog && window.posthog.__loaded, null, { timeout: 30000 }).catch(() => got.errors.push('PostHog never loaded'));
  await act?.(page, got); await page.waitForTimeout(debug ? 4000 : 6000);
  got.names = got.events.map((e) => e.event); await context.close(); return got;
}
const has = (g, name, test = () => true) => g.events.some((e) => e.event === name && test(e.properties || {}));
const press = (page, start) => page.evaluate((s) => { const b = [...document.querySelectorAll('button')].find((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().startsWith(s)); if (!b) throw new Error(`no button ${s}`); b.click(); }, start);
const report = (title, g, wants) => {
  for (const [name, test] of wants) check(`${title}: ${name}`, has(g, name, test), has(g, name, test) ? '' : `got ${[...new Set(g.names)].join(', ') || 'nothing'}`);
  check(`${title}: one pageview, no page errors`, g.names.filter((n) => n === '$pageview').length === 1 && !g.errors.length, g.errors.slice(0, 2).join(' | '));
};
const jobs = [
  async () => report('home', await visit('/?utm_source=test', WIDE, async (p) => { await press(p, 'Zomato'); await p.waitForTimeout(2500); }), [
    ['$pageview', (x) => x.portfolio_surface === 'mat_3d' && x.utm_source === 'test'], ['mat_ready', (x) => x.lit_ms > 0], ['mat_poster_opened', (x) => x.poster === 'zomato']]),
  ...['familysync-jpmorgan', 'mcdonalds-interaction-design', 'pg-haircare', 'glyph', 'zero-my-ai'].map((id) => async () => {
    const path = `/work/${id}`;
    report(path, await visit(path, WIDE, async (p) => {
      const frame = p.frames().find((f) => f !== p.mainFrame() && /story|haircare/.test(f.url())); if (!frame) throw new Error(`no story on ${path}`);
      await frame.waitForLoadState('load'); await p.waitForTimeout(800);
      for (const part of [0.3, 0.6, 0.9, 1]) { await frame.evaluate((k) => scrollTo({ top: document.documentElement.scrollHeight * k, behavior: 'instant' }), part); await p.waitForTimeout(250); }
    }), [['$pageview', (x) => x.path === path && x.portfolio_surface === 'branch_work'], ['project_opened', (x) => x.id === id], ['story_scroll_depth', (x) => x.project_id === id && x.depth_pct === 100]]);
  }),
  async () => report('phone home', await visit('/?utm_source=test', PHONE, async (p) => { for (let i = 0; i < 12; i++) { await p.evaluate(() => scrollBy(0, document.documentElement.scrollHeight / 10)); await p.waitForTimeout(120); } }), [
    ['$pageview', (x) => x.portfolio_surface === 'home_flat' && x.utm_source === 'test' && x.$referring_domain === 'www.linkedin.com'], ['scroll_depth_reached', (x) => x.depth_pct === 100]]),
  async () => { const bot = await visit('/work/bot', WIDE, async (p) => { await p.waitForFunction(() => window.__ready, null, { timeout: 30000 });
    await p.locator('#pick .grid button').first().click(); await p.locator('#talkGo').click(); await p.locator('#q').fill('secret words typed here'); await p.keyboard.press('Enter'); await p.locator('#tabs button[data-t="status"]').click(); });
  report('Bot', bot, [['$pageview', (x) => x.portfolio_surface === 'app_bot'], ['bot_drawer_opened', (x) => x.source === 'rack'], ['bot_chat_opened'], ['bot_prompt_submitted', (x) => x.prompt_length === 23], ['bot_tab_changed', (x) => x.tab === 'printers']]);
  check('Bot: typed words never leave the page', !JSON.stringify(bot.events).includes('secret words')); },
  async () => report('Muse', await visit('/work/muse/', WIDE, async (p) => { await p.locator('#next').click(); await p.waitForTimeout(1200); }), [['$pageview', (x) => x.portfolio_surface === 'app_muse'], ['muse_step_viewed', (x) => x.step === 2]]),
  async () => report('Sound board', await visit('/work/sound-youve-been-wearing', WIDE), [['$pageview', (x) => x.portfolio_surface === 'app_sound']]),
  async () => { const out = await visit('/', WIDE, null, { init: () => localStorage.setItem('portfolio_analytics_opt_out', 'true') }); out.errors = out.errors.filter((e) => e !== 'PostHog never loaded');
  check('opted out: nothing asked for, nothing sent', out.calls === 0 && !out.errors.length, `${out.calls} calls`); },
  async () => { const robot = await visit('/home-flat/', PHONE, null, { debug: false }); check('robots and plain localhost are not counted', robot.calls === 0, `${robot.calls} calls`); },
];
// three pages at a time: more than that and the 3D pages fight over the graphics card
try {
  await Promise.all([0, 1, 2].map(async () => { for (let job; (job = jobs.shift());) await job().catch((e) => check('ran', false, e.message.slice(0, 160))); }));
} finally { await browser.close(); }
console.log(bad ? `\n${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
