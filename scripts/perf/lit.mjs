// Speed kit (speed plan step 2, 2026-12-03). The files that have finished coming in by the time the 3D home is lit
// (probe.mjs counts the requests started before it): how many, how many KB as sent, and the biggest.
// node lit.mjs <url> <out.json>   (one cold load, 1440 by 900 at 2x, no service worker)
import { launch } from './launch.mjs';
import { writeFileSync } from 'node:fs';
const b = await launch();
const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
const p = await c.newPage();
await p.addInitScript(() => { new MutationObserver(() => { if (!window.__lit && document.querySelector('.fb-root[data-lit="true"]')) window.__lit = performance.now(); }).observe(document, { subtree: true, attributes: true, childList: true }); });
await p.goto(process.argv[2], { waitUntil: 'load' });
await p.waitForFunction(() => window.__lit, null, { timeout: 40000 });
const r = await p.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.responseEnd <= window.__lit).map((e) => ({ u: new URL(e.name).pathname, kb: Math.round(e.encodedBodySize / 1024), t: Math.round(e.responseEnd), type: e.initiatorType })));
writeFileSync(process.argv[3], JSON.stringify(r));
const sum = r.reduce((a, e) => a + e.kb, 0);
console.log('before light:', r.length, 'files', sum, 'KB');
for (const e of [...r].sort((a, b) => b.kb - a.kb).slice(0, 30)) console.log(String(e.kb).padStart(5), e.u);
await b.close();
