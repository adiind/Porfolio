// What the Bot page (/work/bot) shows before its 3D is ready, and the move from the home pages into it.
//   node scripts/bot/make-first-frame.mjs --code      writes lib/mat/bot/handoff.ts into the page and the phone home, and the page's preload list
//   node scripts/bot/make-first-frame.mjs <base url>  also takes the pictures again (a headless browser on a served copy of the site) and
//                                                     writes the drawer cards the page's script makes into its HTML
// Run the second after the rack, the mat, the printer or the page's camera changes (then --code is included).
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)); const at = (p) => path.join(root, p);
const PAGE = at('public/work/bot/index.html'); const PICS = at('lib/mat/bot/pictures.json');
const between = (html, mark, text) => { const a = `<!--${mark}:start-->`; const b = `<!--${mark}:end-->`; const i = html.indexOf(a); const j = html.indexOf(b); if (i < 0 || j < i) throw new Error(`no ${mark} marks in the page`); return html.slice(0, i + a.length) + text + html.slice(j); };

/** The handoff as one plain script (window.BotHandoff). */
export async function handoffScript() {
  const out = await build({ entryPoints: [at('lib/mat/bot/handoff.ts')], bundle: true, write: false, format: 'iife', globalName: 'BotHandoff', minify: true, target: 'es2020', legalComments: 'none' });
  return out.outputFiles[0].text.trim();
}
/** Every script the page's own script brings in, so the browser asks for them all at once. */
function preloads(html) {
  const page = path.dirname(PAGE); const seen = new Set();
  const resolve = (from, name) => (name === 'three' ? path.join(page, 'vendor/three.module.js') : name.startsWith('three/addons/') ? path.join(page, 'vendor/jsm', name.slice(13)) : path.resolve(from, name));
  const read = (text, from) => { for (const m of text.matchAll(/(?:^|[\s;}])(?:import|export)\s*(?:[\w*{}\s,$]*?\bfrom\s*)?["']([^"'\n]+)["']/g)) { const f = resolve(from, m[1]); if (seen.has(f) || !existsSync(f)) continue; seen.add(f); read(readFileSync(f, 'utf8'), path.dirname(f)); } };
  read(html.slice(html.indexOf('<script type="module">')), page);
  const rel = (f) => path.relative(page, f);
  return ['<link rel="preload" as="image" href="/work/bot/still/mat.webp" fetchpriority="high">', '<link rel="preload" as="image" href="/work/bot/still/rack.webp" fetchpriority="high">', '<link rel="preload" as="font" type="font/woff2" href="/fonts/flipbook/Geist-Variable.woff2" crossorigin>', ...[...seen].map((f) => `<link rel="modulepreload" href="${rel(f)}">`)].join('\n');
}
/** The page and the phone home's script as they should be (the test compares them with what is committed). */
export async function outputs(html = readFileSync(PAGE, 'utf8')) {
  const code = await handoffScript();
  return { page: between(between(html, 'handoff', `\n<script>${code}</script>\n`), 'preload', `\n${preloads(html)}\n`), phone: `/* Made from lib/mat/bot/handoff.ts by scripts/bot/make-first-frame.mjs: change it there. */\n${code}\n` };
}

async function shoot(base) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
  const dir = mkdtempSync(path.join(tmpdir(), 'bot-')); const file = (n) => path.join(dir, n); const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
  const open = async (width, height, query = '') => { const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 }); await page.goto(`${base}/work/bot?shot${query}`); await page.waitForFunction(() => window.__ready, null, { timeout: 60000 }); await page.waitForTimeout(1200); return page; };
  const take = async (page, what, margin) => { const url = await page.evaluate(([w, m]) => window.__shot(w, m), [what, margin]); writeFileSync(file(`${what}.png`), Buffer.from(url.split(',')[1], 'base64')); };
  const tiny = (src, w, q) => { execFileSync('cwebp', ['-quiet', '-q', String(q), '-alpha_q', '60', '-resize', String(w), '0', src, '-o', file('tiny.webp')]); return `data:image/webp;base64,${readFileSync(file('tiny.webp')).toString('base64')}`; };
  const W = 1440; const H = 900; let page = await open(W, H);
  const ref = await page.evaluate(() => { const c = document.querySelector('canvas'); return { top: parseInt(c.style.top, 10), cw: c.clientWidth, ch: c.clientHeight }; });
  const cards = await page.evaluate(() => [document.querySelector('#pick .grid').innerHTML, document.querySelector('#pick .res').innerHTML, document.querySelector('#toPrinters .dots').innerHTML]);
  // the mat: the pane and a wide margin, so it covers every window's shape; the rack: its own box, cut out by its outline
  const m = [560, 260, 1300, 700]; const near = [60, 40, 60, 40]; const mat = { box: [-m[0], -m[1], ref.cw + m[0] + m[2], ref.ch + m[1] + m[3]] };
  await take(page, 'mat', m); await take(page, 'full', near); await take(page, 'mask', near); await page.close();
  ff('-i', file('full.png'), '-i', file('mask.png'), '-filter_complex', '[1]format=gray[a];[0]format=rgb24[c];[c][a]alphamerge', file('cut.png'));
  const box = await (async () => { const p = await browser.newPage(); const r = await p.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let a = 1e9, b = 1e9, e = 0, f = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4] > 40) { a = Math.min(a, x); e = Math.max(e, x); b = Math.min(b, y); f = Math.max(f, y); } return [a, b, e - a + 1, f - b + 1]; }, `data:image/png;base64,${readFileSync(file('mask.png')).toString('base64')}`); await p.close(); return r; })();
  const pad = 4; const cut = [box[0] - pad, box[1] - pad, box[2] + pad * 2, box[3] + pad * 2].map((x) => Math.max(0, Math.floor(x / 2) * 2));
  ff('-i', file('cut.png'), '-vf', `crop=${cut[2]}:${cut[3]}:${cut[0]}:${cut[1]}`, file('rack.png'));
  execFileSync('cwebp', ['-quiet', '-q', '78', '-alpha_q', '80', '-resize', '1400', '0', file('rack.png'), '-o', at('public/work/bot/still/rack.webp')]);
  execFileSync('cwebp', ['-quiet', '-q', '62', '-resize', '2000', '0', file('mat.png'), '-o', at('public/work/bot/still/mat.webp')]);
  const pics = { ref: { w: W, h: H, top: ref.top }, mat: { ...mat, tiny: tiny(file('mat.png'), 200, 45) }, rack: { box: [cut[0] / 2 - near[0], cut[1] / 2 - near[1], cut[2] / 2, cut[3] / 2], tiny: tiny(file('rack.png'), 150, 50) }, printers: {} };
  for (const [name, w, h] of [['wide', 1440, 900], ['tall', 390, 844]]) {
    page = await open(w, h, '&tab=status'); const size = await page.evaluate(() => { const c = document.querySelector('canvas'); return [c.clientWidth, c.clientHeight]; });
    await take(page, 'printers', [0, 0, 0, 0]); pics.printers[name] = { ref: size, tiny: tiny(file('printers.png'), 110, 50) }; await page.close();
  }
  await browser.close(); writeFileSync(PICS, `${JSON.stringify(pics)}\n`);
  return cards;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let html = readFileSync(PAGE, 'utf8'); const base = process.argv.slice(2).find((a) => a.startsWith('http'));
  if (base) {
    const [grid, res, dots] = await shoot(base.replace(/\/$/, ''));
    const plain = (t) => t.replace(/ aria-pressed="false"/g, '').replace(/ class="on"/g, '');
    html = between(between(between(html, 'grid', plain(grid)), 'res', plain(res)), 'dots', dots);
  }
  const { page, phone } = await outputs(html);
  writeFileSync(PAGE, page); writeFileSync(at('public/home-flat/bot-handoff.js'), phone); console.log('written');
}
