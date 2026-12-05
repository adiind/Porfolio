// What a wheel scroll costs the page's main thread, by kind of work, for one page (the 3D home or a framed story).
// node scripts/perf/scroll-cost.mjs <base> <path> [cpu=4] [runs=3] [steps=45] [dy=200]
// Waits for the page (the home: lit; a story: its frame loaded), scrolls with the wheel at a steady pace, checks the page
// really moved, and prints medians over the runs: main-thread ms by kind (style, layout, script, paint), frames over 33 ms.
// Compare two builds by serving each (serve.mjs) and running this against both, alternating.
import { launch } from './launch.mjs';
const [base, path, cpu = '4', runs = '3', steps = '45', dy = '200'] = process.argv.slice(2);
const KINDS = { UpdateLayoutTree: 'style', Layout: 'layout', FunctionCall: 'script', EvaluateScript: 'script', TimerFire: null, Paint: 'paint', PrePaint: 'paint', Layerize: 'paint', Commit: 'paint', MajorGC: 'gc', MinorGC: 'gc' };
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const all = [];
const browser = await launch();
for (let r = 0; r < +runs; r++) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await page.goto(base + path, { waitUntil: 'load' });
  let target = page.mainFrame();
  if (path === '/' || path === '/mat') await page.waitForSelector('.fb-root[data-lit="true"]', { timeout: 40000 });
  else {
    const handle = await page.waitForSelector('iframe', { timeout: 15000 }).catch(() => null);
    const f = handle && await handle.contentFrame();
    if (f) { await f.waitForLoadState('load'); target = f; }
  }
  await page.waitForTimeout(2500);
  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, 1); await page.waitForTimeout(300);
  const y0 = await target.evaluate(() => scrollY);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: +cpu });
  const ev = []; cdp.on('Tracing.dataCollected', (d) => ev.push(...d.value));
  const done = new Promise((res) => cdp.once('Tracing.tracingComplete', res));
  await cdp.send('Tracing.start', { categories: 'toplevel,devtools.timeline,disabled-by-default-devtools.timeline', transferMode: 'ReportEvents' });
  for (let i = 0; i < +steps; i++) { await page.mouse.wheel(0, +dy); await page.waitForTimeout(30); }
  await page.waitForTimeout(600);
  await cdp.send('Tracing.end'); await done;
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const moved = Math.round((await target.evaluate(() => scrollY)) - y0);
  const busy = new Map(); for (const e of ev) if (e.name === 'RunTask') busy.set(e.pid + ':' + e.tid, (busy.get(e.pid + ':' + e.tid) || 0) + (e.dur || 0));
  const main = [...busy].sort((a, b) => b[1] - a[1])[0][0];
  const out = { moved, style: 0, layout: 0, script: 0, paint: 0, gc: 0, long: 0, longMs: 0 };
  // count only top-level occurrences of each kind (a FunctionCall inside a FunctionCall is not counted twice)
  const open = [];
  for (const e of ev.filter((x) => x.pid + ':' + x.tid === main && x.ph === 'X').sort((a, b) => a.ts - b.ts)) {
    if (e.name === 'RunTask' && e.dur > 33000) { out.long++; out.longMs += e.dur / 1000; }
    const k = KINDS[e.name]; if (!k) continue;
    while (open.length && open[0].end <= e.ts) open.shift();
    if (open.some((o) => o.k === k)) continue;
    out[k] += e.dur / 1000; open.push({ k, end: e.ts + e.dur }); open.sort((a, b) => a.end - b.end);
  }
  for (const k of Object.keys(out)) out[k] = Math.round(out[k]);
  all.push(out);
  await ctx.close();
}
await browser.close();
const m = Object.fromEntries(Object.keys(all[0]).map((k) => [k, med(all.map((o) => o[k]))]));
console.log(`${path} cpu${cpu} median of ${runs}: moved ${m.moved}px | style ${m.style} layout ${m.layout} script ${m.script} paint ${m.paint} gc ${m.gc} ms | tasks>33ms ${m.long} (${m.longMs} ms)   runs: ${all.map((o) => o.style + o.layout + o.script).join(',')}`);
