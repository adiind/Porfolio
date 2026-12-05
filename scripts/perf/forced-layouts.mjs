// Forced style and layout work during a wheel scroll, grouped by the script line that asked for it (deterministic: a count, not a timing).
// node scripts/perf/forced-layouts.mjs <base> <path> [cpu=4] [waitMs=2500] [steps=40] [dy=180]
import { launch } from './launch.mjs';
const [base, path, cpu = '4', wait = '2500', steps='40', dy='180'] = process.argv.slice(2);
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await page.goto(base + path, { waitUntil: 'load' });
if (path === '/') await page.waitForSelector('.fb-root[data-lit="true"]', { timeout: 40000 }).catch(() => {});
await page.waitForTimeout(+wait);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: +cpu });
const events = [];
cdp.on('Tracing.dataCollected', (d) => events.push(...d.value));
const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
await cdp.send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline.stack', transferMode: 'ReportEvents' });
await page.mouse.move(720, 450);
for (let i = 0; i < +steps; i++) { await page.mouse.wheel(0, +dy); await page.waitForTimeout(30); }
await page.waitForTimeout(500);
await cdp.send('Tracing.end'); await done;
const agg = new Map();
for (const e of events) {
  if (!['Layout', 'UpdateLayoutTree'].includes(e.name)) continue;
  const st = e.args?.beginData?.stackTrace || e.args?.data?.stackTrace;
  if (!st?.length) continue;
  const top = st.slice(0, 3).map((f) => `${f.url.split('/').pop()}:${f.lineNumber}:${f.columnNumber}:${f.functionName}`).join(' < ');
  const k = `${e.name} ${top}`; const v = agg.get(k) || [0, 0]; v[0]++; v[1] += (e.dur || 0) / 1000; agg.set(k, v);
}
for (const [k, v] of [...agg].sort((a, b) => b[1][1] - a[1][1]).slice(0, 15)) console.log(`${v[1].toFixed(0)}ms x${v[0]} ${k}`);
await b.close();
