// Runtime smoothness & animation profiler across every portfolio surface.
// Usage: node scripts/perf/smoothness.mjs <baseUrl> [outJson]
// Measures load bytes, first-paint/ready time, active scroll/interaction p50/p95/max frame ms,
// dropped frames (>33ms, >50ms), Long Animation Frames (LoAF), CDP LayoutCount & RecalcStyleCount,
// and idle main-thread utilization.
import { writeFileSync } from 'node:fs';
import { launch } from './launch.mjs';

const [baseArg = 'http://127.0.0.1:4881', outPath] = process.argv.slice(2);
const base = baseArg.replace(/\/$/, '');

const INIT_SCRIPT = () => {
  window.__sm = { frames: [], loafs: [], longtasks: [] };
  let last = 0;
  const tick = (t) => {
    if (last) window.__sm.frames.push([Math.round(t), +(t - last).toFixed(2)]);
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        window.__sm.loafs.push({ t: Math.round(e.startTime), dur: Math.round(e.duration), block: Math.round(e.blockingDuration || 0) });
      }
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        window.__sm.longtasks.push([Math.round(e.startTime), Math.round(e.duration)]);
      }
    }).observe({ type: 'longtask', buffered: true });
  } catch {}
};

function summarizeFrames(frames) {
  if (!frames.length) return { n: 0, p50: 0, p95: 0, max: 0, over20: 0, over33: 0, over50: 0 };
  const d = frames.map((f) => f[1]).sort((a, b) => a - b);
  const q = (p) => +d[Math.min(d.length - 1, Math.floor(d.length * p))].toFixed(1);
  return {
    n: d.length,
    p50: q(0.5),
    p95: q(0.95),
    max: +d[d.length - 1].toFixed(1),
    over20: d.filter((x) => x > 20).length,
    over33: d.filter((x) => x > 33.4).length,
    over50: d.filter((x) => x > 50).length,
  };
}

async function getMetrics(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
}

async function measureScrollRoute(browser, { name, path, viewport, mobile = false, waitSel, scrollSteps = 60, wheelDy = 140 }) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: mobile,
    hasTouch: mobile,
    ...(mobile ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' } : {}),
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Performance.enable');
  let totalBytes = 0;
  let reqCount = 0;
  cdp.on('Network.loadingFinished', (e) => { totalBytes += e.encodedDataLength; reqCount += 1; });
  await page.addInitScript(INIT_SCRIPT);

  const t0 = Date.now();
  await page.goto(`${base}${path}`, { waitUntil: 'load', timeout: 60000 });
  if (waitSel) {
    await page.waitForSelector(waitSel, { timeout: 35000 }).catch(() => {});
  }
  await page.waitForTimeout(1200);
  const readyMs = Date.now() - t0;

  // Measure active scrolling (use mouse wheel on desktop, smooth scroll steps on mobile)
  const startMark = await page.evaluate(() => ({
    f: window.__sm.frames.length,
    l: window.__sm.loafs.length,
    lt: window.__sm.longtasks.length,
  }));
  const m0 = await getMetrics(cdp);
  await page.mouse.move(viewport.width / 2, viewport.height / 2);
  for (let i = 0; i < scrollSteps; i += 1) {
    if (mobile) {
      await page.evaluate((dy) => window.scrollBy(0, dy), wheelDy);
    } else {
      await page.mouse.wheel(0, wheelDy);
    }
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(400);
  const m1 = await getMetrics(cdp);
  const scrollData = await page.evaluate((s) => ({
    frames: window.__sm.frames.slice(s.f),
    loafs: window.__sm.loafs.slice(s.l),
    longtasks: window.__sm.longtasks.slice(s.lt),
  }), startMark);

  // Also measure idle 2.5s after scroll settles
  await page.waitForTimeout(600);
  const mi0 = await getMetrics(cdp);
  await page.waitForTimeout(2500);
  const mi1 = await getMetrics(cdp);

  await context.close();
  return {
    name,
    path,
    kb: Math.round(totalBytes / 1024),
    reqs: reqCount,
    readyMs,
    scroll: {
      frames: summarizeFrames(scrollData.frames),
      loafs: scrollData.loafs.length,
      loafMaxMs: scrollData.loafs.reduce((m, e) => Math.max(m, e.dur), 0),
      longtasks: scrollData.longtasks.length,
      layouts: m1.LayoutCount - m0.LayoutCount,
      styleRecalcs: m1.RecalcStyleCount - m0.RecalcStyleCount,
      scriptMs: Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000),
    },
    idle: {
      busyPct: Math.round(((mi1.TaskDuration - mi0.TaskDuration) / 2.5) * 100),
      scriptPct: Math.round(((mi1.ScriptDuration - mi0.ScriptDuration) / 2.5) * 100),
      layouts: mi1.LayoutCount - mi0.LayoutCount,
      heapMB: Math.round(mi1.JSHeapUsedSize / 1048576),
    },
  };
}

async function measure3DSubApp(browser, { name, path }) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Performance.enable');
  let totalBytes = 0;
  let reqCount = 0;
  cdp.on('Network.loadingFinished', (e) => { totalBytes += e.encodedDataLength; reqCount += 1; });
  await page.addInitScript(INIT_SCRIPT);

  const t0 = Date.now();
  await page.goto(`${base}${path}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(2000);
  const readyMs = Date.now() - t0;

  // Active drag/pointer sweep
  const f0 = await page.evaluate(() => window.__sm.frames.length);
  const m0 = await getMetrics(cdp);
  await page.mouse.move(720, 450);
  for (let i = 0; i < 30; i += 1) {
    await page.mouse.move(500 + i * 15, 420 + Math.sin(i * 0.3) * 80);
    await page.waitForTimeout(16);
  }
  const m1 = await getMetrics(cdp);
  const activeFrames = await page.evaluate((s) => window.__sm.frames.slice(s), f0);

  // Idle measurement (wait 5s for any intro/demo to settle or measure steady state)
  await page.waitForTimeout(3000);
  const mi0 = await getMetrics(cdp);
  const fi0 = await page.evaluate(() => window.__sm.frames.length);
  await page.waitForTimeout(3000);
  const mi1 = await getMetrics(cdp);
  const idleFrames = await page.evaluate((s) => window.__sm.frames.slice(s), fi0);

  await context.close();
  return {
    name,
    path,
    kb: Math.round(totalBytes / 1024),
    reqs: reqCount,
    readyMs,
    active: {
      frames: summarizeFrames(activeFrames),
      scriptMs: Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000),
    },
    idle: {
      frames: summarizeFrames(idleFrames),
      busyPct: Math.round(((mi1.TaskDuration - mi0.TaskDuration) / 3) * 100),
      scriptPct: Math.round(((mi1.ScriptDuration - mi0.ScriptDuration) / 3) * 100),
      heapMB: Math.round(mi1.JSHeapUsedSize / 1048576),
    },
  };
}

const browser = await launch();
const report = [];
try {
  const scrollTargets = [
    { name: 'home-3d', path: '/', viewport: { width: 1440, height: 900 }, waitSel: '.fb-root[data-lit="true"]', scrollSteps: 65, wheelDy: 130 },
    { name: 'phone-flat', path: '/home-flat/', viewport: { width: 390, height: 844 }, mobile: true, scrollSteps: 35, wheelDy: 240 },
    { name: 'zero', path: '/work/zero-my-ai', viewport: { width: 1440, height: 900 }, scrollSteps: 60, wheelDy: 220 },
    { name: 'pg', path: '/work/pg-haircare', viewport: { width: 1440, height: 900 }, scrollSteps: 60, wheelDy: 220 },
    { name: 'glyph', path: '/work/glyph', viewport: { width: 1440, height: 900 }, scrollSteps: 60, wheelDy: 220 },
    { name: 'familysync', path: '/work/familysync-jpmorgan', viewport: { width: 1440, height: 900 }, scrollSteps: 60, wheelDy: 220 },
    { name: 'squad-up', path: '/work/mcdonalds-interaction-design', viewport: { width: 1440, height: 900 }, scrollSteps: 60, wheelDy: 220 },
    { name: 'surya', path: '/work/surya', viewport: { width: 1440, height: 900 }, scrollSteps: 50, wheelDy: 180 },
  ];
  for (const t of scrollTargets) {
    const r = await measureScrollRoute(browser, t);
    report.push(r);
    console.log(`${r.name.padEnd(12)} ${String(r.kb).padStart(5)} KB (${String(r.reqs).padStart(3)} reqs) | scroll p50=${r.scroll.frames.p50} p95=${r.scroll.frames.p95} max=${r.scroll.frames.max}ms >33=${r.scroll.frames.over33} loaf=${r.scroll.loafs} layouts=${r.scroll.layouts} | idle busy=${r.idle.busyPct}% script=${r.idle.scriptPct}%`);
  }
  for (const t of [
    { name: 'bot-3d', path: '/work/bot' },
    { name: 'sound-3d', path: '/work/sound-youve-been-wearing' },
  ]) {
    const r = await measure3DSubApp(browser, t);
    report.push(r);
    console.log(`${r.name.padEnd(12)} ${String(r.kb).padStart(5)} KB (${String(r.reqs).padStart(3)} reqs) | active p50=${r.active.frames.p50} p95=${r.active.frames.p95} max=${r.active.frames.max}ms >33=${r.active.frames.over33} | idle busy=${r.idle.busyPct}% script=${r.idle.scriptPct}%`);
  }
  if (outPath) writeFileSync(outPath, JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
