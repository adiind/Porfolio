// A visitor who clicks the moment the home lights up: does anything still have to be made then? (Adi, 2026-12-23: "it just
// stuttered so much because I clicked things early because things loaded early.")
//   node scripts/perf/early.mjs <base> [ids,comma,separated] [cpu=1] [wait=0]
// Each object gets a freshly loaded home and one real click, `wait` ms after the light is full. One line per object: ms to
// the light, then, over the 2.6 s after the click, the longest frame, frames over 34 ms, frames over 50 ms, and the time held in long tasks.
// `scroll` and `rest` are visitors who scroll at once, or do nothing: work left over shows there too.
import { launch } from './launch.mjs';
import { THINGS } from './things.mjs';
const [baseArg, only = '', cpu = '1', wait = '0'] = process.argv.slice(2);
const base = baseArg.replace(/\/$/, '');
const ids = only ? only.split(',') : ['rest', 'scroll', 'self', 'zomato', 'snapdeal', 'decks', 'resume', 'photo', 'github', 'surya', 'jarvis', 'floppies'];
const kill = setTimeout(() => { console.log('hard timeout'); process.exit(2); }, 20000 + ids.length * 15000);
const browser = await launch();
for (const id of ids) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e).slice(0, 100)));
  if (+cpu > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +cpu });
  await page.addInitScript(() => { window.__long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push([e.startTime, e.duration]))).observe({ entryTypes: ['longtask'] }); });
  await page.goto(`${base}/`);
  const lit = await page.waitForFunction(() => document.querySelector('.fb-root[data-lit="true"]') && performance.now(), null, { timeout: 60000, polling: 'raf' }).then((h) => h.jsonValue());
  if (+wait) await page.waitForTimeout(+wait);
  await page.evaluate(() => { window.__f = []; let last = performance.now(); window.__t0 = last; const tick = () => { const n = performance.now(); window.__f.push(n - last); last = n; if (n - window.__t0 < 2600) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  const t = THINGS[id];
  if (id === 'scroll') { await page.mouse.move(700, 500); for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 40); await page.waitForTimeout(16); } }
  else if (t?.button) await page.evaluate((name) => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent || '').startsWith(name))?.click(), t.button);
  else if (t) { let y = t.y; if (y > 880) { await page.evaluate(() => scrollTo({ top: 655, behavior: 'instant' })); await page.waitForTimeout(80); y -= 655; } await page.mouse.click(t.x, y); }
  await page.waitForTimeout(2700);
  const r = await page.evaluate(() => { const f = window.__f; const l = window.__long.filter(([s, d]) => s + d > window.__t0); return { worst: Math.round(Math.max(...f)), over34: f.filter((x) => x > 34).length, over50: f.filter((x) => x > 50).length, held: Math.round(l.reduce((a, [, d]) => a + d, 0)), at: location.search }; });
  console.log(`${id.padEnd(9)} lit ${Math.round(lit)}  worst ${r.worst}  >34 ${r.over34}  >50 ${r.over50}  held ${r.held} ms  ${r.at}${errors.length ? ' ERR ' + errors[0] : ''}`);
  await context.close();
}
clearTimeout(kill); await browser.close();
