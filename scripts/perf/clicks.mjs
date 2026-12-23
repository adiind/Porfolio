// Every click on the home, timed: what the visitor sees, and which frames were held.
//   node scripts/perf/clicks.mjs <base> <look|frames> [cpu] [ids,comma,separated] [label]
//   WAIT=400: click that soon after the light (a visitor who does not wait); SCROLLED=1: click right after a scroll; KEEP=<dir>: keep the film.
// look:   films the window (Chrome's own screencast, small) and reads from the film: ms from the click to the first change on
//         screen (first), to 10% (ten) and 90% of the way to the final picture, and to the final picture; the same for Escape. Also how long the
//         page takes to be back at the wide view (when it answers the next click).
// frames: no film (filming costs frames): longest frame, frames over 33 and 50 ms, and long tasks, for the open and the close.
// Every object gets a freshly loaded home, so each open is that object's first. One JSON line per object. ffmpeg must be installed.
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { exe } from './launch.mjs';
import { THINGS } from './things.mjs';

const [baseArg, how = 'look', cpu = '1', only = '', label = ''] = process.argv.slice(2);
const base = baseArg.replace(/\/$/, '');
const W = 1440; const H = 900; const SECOND = 655;
const ids = only ? only.split(',') : Object.keys(THINGS);
const kill = setTimeout(() => { console.log(JSON.stringify({ error: 'hard timeout' })); process.exit(2); }, 30000 + ids.length * 22000);
// (a page left for another one is kept by the browser and comes back as it was, as in a visitor's Chrome: Playwright turns that off)
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--mute-audio', '--hide-scrollbars'], ignoreDefaultArgs: ['--disable-back-forward-cache'] });

const TW = 144; const TH = 90;
/** Films the window: frames in the order they were shown, each with the time it was shown (ms, the wall clock). */
async function film(cdp) {
  const shots = [];
  const on = (e) => { shots.push({ at: e.metadata.timestamp * 1000, data: e.data }); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); };
  cdp.on('Page.screencastFrame', on);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: 480, maxHeight: 300, everyNthFrame: 1 });
  return async () => { await cdp.send('Page.stopScreencast').catch(() => {}); cdp.off('Page.screencastFrame', on); return shots.sort((a, b) => a.at - b.at); };
}
function pixels(shots) {
  const dir = path.join(os.tmpdir(), `clicks-${process.pid}`); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  shots.forEach((s, i) => writeFileSync(path.join(dir, `${String(i).padStart(5, '0')}.jpg`), Buffer.from(s.data, 'base64')));
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(dir, '%05d.jpg'), '-vf', `scale=${TW}:${TH}:flags=area,format=rgb24`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 });
  rmSync(dir, { recursive: true, force: true });
  const n = TW * TH * 3; return shots.map((_, i) => r.stdout.subarray(i * n, (i + 1) * n));
}
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
/** Share of the window's small squares that changed by more than a little (a hover's ring or the drifting light does not count). */
const moved = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++; return n / (a.length / 3); };
const spread = (a) => { let m = 0; for (let i = 0; i < a.length; i++) m += a[i]; m /= a.length; let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - m); return s / a.length; };
/** Reads a film: first change after t0, 90% there, there, and any empty (one-colour) frames in between. */
function read(shots, t0) {
  const px = pixels(shots); const before = px[Math.max(0, shots.findIndex((s) => s.at > t0) - 1)] ?? px[0]; const last = px[px.length - 1];
  const all = diff(before, last) || 1;
  // (what already moves with no click, the drifting light and the hover's own lift, in the 0.4 s before it: a change must beat that)
  const rest = Math.max(0.006, 2 * Math.max(0, ...px.filter((_, i) => shots[i].at <= t0).map((p) => moved(p, before)))); let first = null; let ten = null; let ninety = null; let done = null; let empty = 0;
  shots.forEach((s, i) => {
    if (s.at <= t0) return; const ms = Math.round(s.at - t0);
    if (first === null && moved(px[i], before) > rest) first = ms;
    if (ten === null && diff(px[i], before) > all * 0.1) ten = ms;
    const left = diff(px[i], last);
    if (left > all * 0.1) ninety = null; else if (ninety === null) ninety = ms;
    if (moved(px[i], last) > 0.02) done = null; else if (done === null) done = ms;
    if (spread(px[i]) < 2.5) empty += (shots[i + 1]?.at ?? s.at) - s.at;
  });
  return { first, ten, ninety, done, emptyMs: Math.round(empty), shots: shots.length };
}
const frameStat = (f) => { const d = f.map((x) => x[1]); return { n: d.length, worst: Math.round(Math.max(0, ...d)), over33: d.filter((x) => x > 33.4).length, over50: d.filter((x) => x > 50).length }; };
const HOOK = () => {
  window.__f = []; window.__l = []; window.__downs = [];
  let last = 0; const tick = (t) => { if (last) window.__f.push([performance.timeOrigin + t, t - last]); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__l.push([performance.timeOrigin + e.startTime, Math.round(e.duration)]))).observe({ type: 'longtask' }); } catch {}
  addEventListener('pointerup', () => window.__downs.push(performance.timeOrigin + performance.now()), true);
  addEventListener('keydown', () => window.__downs.push(performance.timeOrigin + performance.now()), true);
};

const cell = (r) => (!r ? '-' : how === 'look' ? `first ${r.first} ten ${r.ten} ninety ${r.ninety} done ${r.done}${r.emptyMs ? ` EMPTY ${r.emptyMs}` : ''}` : `worst ${r.worst} >33 ${r.over33} >50 ${r.over50} long [${r.long}]`);
const row = (o) => `${o.label} ${o.how} x${o.cpu} ${o.id.padEnd(9)} open: ${cell(o.open)} | close: ${cell(o.close)} home ${o.close?.wideMs ?? '-'}${o.error ? ` ERROR ${o.error}` : ''}${o.errors ? ` PAGE ERRORS ${o.errors}` : ''} ${o.closedAt ?? ''}`;
for (const id of ids) {
  const thing = THINGS[id]; const out = { label, how, cpu: +cpu, id };
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e).slice(0, 140)));
  const cdp = await context.newCDPSession(page);
  await page.addInitScript(HOOK);
  try {
    await page.goto(`${base}/`, { waitUntil: 'commit' });
    await page.waitForSelector('.fb-root[data-lit="true"]', { timeout: 60000 });
    if (+cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +cpu });
    await page.waitForTimeout(Number(process.env.WAIT ?? 2800));
    if (process.env.SCROLLED) { for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, i < 15 ? 60 : -60); await page.waitForTimeout(12); } }
    let at = { x: thing.x, y: thing.y };
    if (thing.css) {
      const y = thing.room ? await page.evaluate((css) => { const r = document.querySelector(css); let t = 900; for (let n = r; n; n = n.offsetParent) t += n.offsetTop; return t; }, thing.room) : await page.evaluate((css) => { const el = [...document.querySelectorAll(css)].find((e) => e.getBoundingClientRect().width > 40); if (!el) return null; let t = 0; for (let n = el; n; n = n.offsetParent) t += n.offsetTop; return t; }, thing.css);
      if (y === null) throw new Error(`no ${thing.css}`);
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), Math.max(0, y - 350)); await page.waitForTimeout(1600);
      at = await page.evaluate((css) => { for (const e of document.querySelectorAll(css)) { const r = e.getBoundingClientRect(); const x = r.left + r.width / 2; const y = r.top + r.height / 2; if (r.width > 40 && y > 80 && y < innerHeight - 80) return { x, y }; } return null; }, thing.css);
      if (!at) throw new Error('not on screen');
    } else if (thing.button) {
      const surf = await page.evaluate((want) => { const b = [...document.querySelectorAll('.fb-sr button')].find((e) => (e.textContent || '').trim().startsWith(want)); return b ? b.textContent.trim().slice(0, 40) : null; }, thing.button);
      if (!surf) throw new Error(`no button ${thing.button}`);
      out.button = surf;
      if (thing.button !== 'Résumé') { await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), SECOND); await page.waitForTimeout(900); }
    } else if (thing.y > 800) { await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), SECOND); at.y -= SECOND; await page.waitForTimeout(900); }
    if (at.x) { await page.mouse.move(at.x - 60, at.y + 30); await page.waitForTimeout(80); await page.mouse.move(at.x, at.y, { steps: 4 }); }
    await page.waitForTimeout(process.env.WAIT ? 60 : thing.hoverMs ?? 450);
    const from = page.url(); const scrollFrom = await page.evaluate(() => scrollY);
    const act = async (go, ms) => {
      const stop = how === 'look' ? await film(cdp) : null; if (stop) await page.waitForTimeout(400);
      await page.evaluate(() => { window.__f.length = 0; window.__l.length = 0; window.__downs.length = 0; });
      const t0 = Date.now(); await go(); const r = {};
      const until = t0 + ms; let wideAt = null; let urlAt = null;
      while (Date.now() < until) {
        const st = await page.evaluate(() => ({ mode: document.querySelector('.fb-down') ? (document.querySelector('.fb-down').getAttribute('data-shown') === 'true' ? 'wide' : 'busy') : null })).catch(() => null);
        if (urlAt === null && page.url() !== from) urlAt = Date.now() - t0;
        const home = st?.mode === 'wide' && new URL(page.url()).pathname + new URL(page.url()).search === '/';
        if (!home) wideAt = null; else if (wideAt === null) wideAt = Date.now() - t0;
        await page.waitForTimeout(how === 'look' ? 40 : 60);
      }
      r.urlMs = urlAt; r.wideMs = wideAt;
      if (stop) { const shots = await stop(); if (shots.length) Object.assign(r, read(shots, t0)); if (process.env.KEEP) { const d = path.join(process.env.KEEP, `${label || 'run'}-${id}-${r.kind ?? ''}${Date.now()}`); mkdirSync(d, { recursive: true }); shots.forEach((s) => writeFileSync(path.join(d, `${String(Math.max(0, Math.round(s.at - t0))).padStart(5, '0')}.jpg`), Buffer.from(s.data, 'base64'))); } }
      else { const f = await page.evaluate(() => ({ f: window.__f, l: window.__l })).catch(() => ({ f: [], l: [] })); Object.assign(r, frameStat(f.f.filter((x) => x[0] >= t0)), { long: f.l.filter((x) => x[0] >= t0).map(([a, d]) => `${d}@${Math.round(a - t0)}`).join(' ') }); }
      return r;
    };
    out.open = await act(async () => {
      if (at.x) await page.mouse.click(at.x, at.y);
      else await page.evaluate((want) => [...document.querySelectorAll('.fb-sr button')].find((e) => (e.textContent || '').trim().startsWith(want)).click(), thing.button);
    }, thing.open);
    out.openedAt = page.url().replace(base, '');
    out.opened = page.url() !== from || await page.evaluate(() => Boolean(document.querySelector('.tm-layer[data-picked="true"]'))).catch(() => false);
    if (!out.opened) throw new Error('the click opened nothing');
    out.close = await act(() => page.keyboard.press('Escape'), thing.close);
    out.closedAt = page.url().replace(base, ''); out.scroll = [scrollFrom, await page.evaluate(() => scrollY).catch(() => null)];
  } catch (e) { out.error = String(e).slice(0, 160); }
  if (errors.length) out.errors = errors;
  console.log(process.env.FULL ? JSON.stringify(out) : row(out));
  await context.close();
}
await browser.close(); clearTimeout(kill);
