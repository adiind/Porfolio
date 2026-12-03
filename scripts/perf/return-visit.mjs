// node return-visit.mjs <dist> <port> [delayMs=60] [rounds=3] [path=/]
// What a return visit costs with public/sw.js (the device keeps the site's files) and without it, on the same build and
// the same local server, runs alternating. Per run: a first visit fills the caches, then two return visits are measured:
// time until the room is lit, and what reached the server (requests, "not changed" answers, bytes sent in full).
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './launch.mjs';
const [dist, port, delay = '60', rounds = '3', at = '/'] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const server = spawn('node', [path.join(here, 'serve.mjs'), dist, port, delay], { stdio: 'ignore' });
const stop = (code) => { server.kill(); process.exit(code); };
setTimeout(() => { console.log('hard timeout'); stop(2); }, 280000);
const base = `http://127.0.0.1:${port}`;
const hits = async () => (await fetch(`${base}/__hits`)).json();
await new Promise((r) => setTimeout(r, 600));
const browser = await launch();
const phone = at.startsWith('/home-flat');
const mark = () => { new MutationObserver(() => { if (!window.__lit && document.querySelector('.fb-root[data-lit="true"]')) window.__lit = performance.now(); }).observe(document, { subtree: true, attributes: true, childList: true }); };
async function visit(context, settle) {
  const page = await context.newPage();
  await page.addInitScript(mark);
  await page.goto(base + at, { waitUntil: 'load' });
  let lit = null;
  if (!phone) { await page.waitForFunction(() => window.__lit, null, { timeout: 40000 }); lit = Math.round(await page.evaluate(() => window.__lit)); }
  else lit = Math.round(await page.evaluate(() => performance.getEntriesByType('navigation')[0].loadEventEnd));
  await page.waitForTimeout(settle);
  await page.close();
  return lit;
}
const out = { off: [], on: [] };
for (let i = 0; i < +rounds; i++) for (const mode of i % 2 ? ['on', 'off'] : ['off', 'on']) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 2, serviceWorkers: mode === 'on' ? 'allow' : 'block' });
  await visit(context, 6000); await hits();
  for (let v = 0; v < 2; v++) { const lit = await visit(context, 1500); out[mode].push({ lit, ...(await hits()) }); }
  await context.close();
}
await browser.close();
const mid = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const sum = (runs) => ({ runs: runs.length, litMs: mid(runs.map((r) => r.lit)), requests: mid(runs.map((r) => r.n)), notChanged: mid(runs.map((r) => r.notChanged)), fullKb: Math.round(mid(runs.map((r) => r.bytes)) / 1024), allLit: runs.map((r) => r.lit), allRequests: runs.map((r) => r.n) });
console.log(JSON.stringify({ at, delayMs: +delay, without: sum(out.off), with: sum(out.on) }, null, 1));
stop(0);
