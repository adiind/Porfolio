// Frame times of Self's play on the home (a real click, the first play after a fresh load), headless with the real GPU.
//   node scripts/perf/self-frames.mjs [base] [scale] [runs]
import { launch } from './launch.mjs';
const base = (process.argv[2] ?? 'http://127.0.0.1:4731').replace(/\/$/, '');
const scale = Number(process.argv[3] ?? 2); const runs = Number(process.argv[4] ?? 3);
const browser = await launch({ headless: true });
for (let run = 0; run < runs; run += 1) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: scale });
  const page = await context.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await page.goto(`${base}/`);
  await page.waitForSelector('.fb-root[data-lit="true"]', { timeout: 60000 });
  await page.waitForTimeout(5000);
  await page.mouse.move(609, 351); await page.waitForTimeout(600);
  await page.evaluate(() => { window.__gaps = []; let last = 0; const tick = (now) => { if (last) window.__gaps.push(now - last); last = now; window.__raf = requestAnimationFrame(tick); }; window.__raf = requestAnimationFrame(tick); window.__long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); });
  await page.waitForTimeout(400);
  const rest = await page.evaluate(() => { const g = window.__gaps.slice(); window.__gaps.length = 0; return g; });
  await page.mouse.click(609, 351);
  await page.waitForTimeout(3100);
  const r = await page.evaluate(() => { cancelAnimationFrame(window.__raf); const g = window.__gaps.slice().sort((a, b) => a - b); return { n: g.length, median: g[Math.floor(g.length / 2)], p95: g[Math.floor(g.length * 0.95)], worst: g[g.length - 1], over25: g.filter((x) => x > 25).length, over34: g.filter((x) => x > 34).length, over50: g.filter((x) => x > 50).length, long: window.__long, at: document.getElementById('self-vault').dataset.at }; });
  const restWorst = Math.max(...rest);
  console.log(`${scale}x run ${run + 1}: frames ${r.n} median ${r.median.toFixed(1)} p95 ${r.p95.toFixed(1)} worst ${r.worst.toFixed(1)} | >25ms ${r.over25} >34ms ${r.over34} >50ms ${r.over50} | long tasks ${JSON.stringify(r.long)} | rest before click worst ${restWorst.toFixed(1)} | at ${r.at} | errors ${errs.length}`);
  await context.close();
}
await browser.close();
