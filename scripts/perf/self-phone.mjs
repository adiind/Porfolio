// Self on the phone home: its scroll (the vault), every screen of it, headless at 390 by 844 and on the no-3D page wide.
//   node scripts/perf/self-phone.mjs <base> <outDir>
import { chromium } from 'playwright';
const base = process.argv[2]; const out = process.argv[3];
const browser = await chromium.launch();
for (const [w, h, name] of [[390, 844, 'phone'], [1280, 800, 'wide']]) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 500, hasTouch: w < 500 });
  const page = await context.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 160))); page.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 160)));
  page.on('response', (r) => { if (r.status() >= 400) errs.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${base}${w < 500 ? '/' : '/home-flat/index.html'}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  console.log(name, 'page:', await page.evaluate(() => location.pathname), '| self tile:', await page.evaluate(() => !!document.querySelector('.bx-self')));
  await page.evaluate(() => document.querySelector('.bx-self').click());
  await page.waitForTimeout(1800);
  const info = await page.evaluate(() => { const t = document.querySelector('.self-story-track'); const d = document.querySelector('.self-story-dialog'); return { open: d.open, vault: t.dataset.vault, hash: location.hash, scrollH: t.scrollHeight, clientH: t.clientHeight, sideways: t.scrollWidth > t.clientWidth + 1, text: t.innerText.length, imgs: [...t.querySelectorAll('img')].map((i) => i.naturalWidth > 0).filter((x) => !x).length }; });
  console.log(name, JSON.stringify(info), 'errors', JSON.stringify(errs));
  const steps = Math.ceil(info.scrollH / (info.clientH * 0.85));
  for (let i = 0; i < steps; i += 1) { await page.evaluate((y) => { const t = document.querySelector('.self-story-track'); t.style.scrollBehavior = 'auto'; t.scrollTop = y; }, i * info.clientH * 0.85); await page.waitForTimeout(250); await page.screenshot({ path: `${out}/${name}-${i}.png` }); }
  console.log(name, 'shots', steps);
  await page.evaluate(() => document.querySelector('.self-story-back').click()); await page.waitForTimeout(500);
  console.log(name, 'after Back: open', await page.evaluate(() => document.querySelector('.self-story-dialog').open), 'hash', await page.evaluate(() => location.hash));
  await context.close();
}
await browser.close();
