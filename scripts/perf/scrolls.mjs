// Scrolling the 3D home, three ways: slowly, a fast flick to the bottom and back, and slowly from the moment the light is on.
//   node scripts/perf/scrolls.mjs <base> [cpu=1] [label]
// One line per way: longest frame, frames over 33 and 50 ms, of how many. Each on a freshly loaded home, with real wheel events.
import { launch } from './launch.mjs';
const [baseArg, cpu = '1', label = ''] = process.argv.slice(2); const base = baseArg.replace(/\/$/, '');
const kill = setTimeout(() => { console.log('hard timeout'); process.exit(2); }, 100000);
const browser = await launch();
const WAYS = { early: { wait: 0, dy: 40, n: 200, every: 25 }, slow: { wait: 3000, dy: 40, n: 160, every: 25 }, flick: { wait: 3000, dy: 420, n: 22, every: 16, back: true } };
for (const [way, w] of Object.entries(WAYS)) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }); const page = await ctx.newPage();
  await page.goto(`${base}/`); await page.waitForSelector('.fb-root[data-lit="true"]', { timeout: 60000 });
  if (+cpu > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +cpu });
  await page.waitForTimeout(w.wait); await page.mouse.move(1380, 450);
  await page.evaluate(() => { window.__f = []; let last = performance.now(); const t = () => { const now = performance.now(); window.__f.push(now - last); last = now; requestAnimationFrame(t); }; requestAnimationFrame(t); });
  const wheel = async (dy) => { for (let i = 0; i < w.n; i++) { await page.mouse.wheel(0, dy); await page.waitForTimeout(w.every); } };
  await wheel(w.dy); await page.waitForTimeout(500); const deep = await page.evaluate(() => Math.round(scrollY));
  if (w.back) { await wheel(-w.dy); await page.waitForTimeout(700); }
  const r = await page.evaluate(() => { const f = window.__f; return { worst: Math.round(Math.max(...f)), o33: f.filter((x) => x > 34).length, o50: f.filter((x) => x > 51).length, n: f.length }; });
  console.log(`${label} x${cpu} ${way.padEnd(6)} to ${deep}px: worst ${r.worst} >33 ${r.o33} >50 ${r.o50} of ${r.n}`); await ctx.close();
}
await browser.close(); clearTimeout(kill);
