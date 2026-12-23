// What happens to a visitor who does not wait: Escape in the middle of an open, Escape twice, a click on something else on
// the way back up. Each is a real key or click on a freshly loaded home.
//   node scripts/perf/interrupt.mjs <base> [ids] [tests] [cpu]      tests: early,twice,next,double
// early: click, Escape 350 ms later: ms from Escape until the home is back at the wide view.
// twice: click, wait until open, Escape, Escape again 150 ms later: the page must still be the home.
// next:  click, wait until open, Escape, then 250 ms later click another thing: does it open, and how long after that click?
// double: a double-click: it must open, and stay open.
import { launch } from './launch.mjs';
import { THINGS } from './things.mjs';
const [baseArg, only = '', tests = 'early,twice,next,double', cpu = '1'] = process.argv.slice(2);
const base = baseArg.replace(/\/$/, ''); const ids = only ? only.split(',') : ['zomato', 'snapdeal', 'resume', 'decks', 'floppies', 'surya', 'self'];
const kill = setTimeout(() => { console.log('hard timeout'); process.exit(2); }, 20000 + ids.length * tests.split(',').length * 14000);
const browser = await launch();
const wide = () => document.querySelector('.fb-down')?.getAttribute('data-shown') === 'true';
for (const id of ids) for (const test of tests.split(',')) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
  const out = { id, test };
  try {
    await page.goto('about:blank'); await page.goto(`${base}/`); await page.waitForSelector('.fb-root[data-lit="true"]', { timeout: 60000 });
    if (+cpu > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +cpu });
    await page.waitForTimeout(2300);
    // (the home answers again: another thing opens when it is clicked)
    const press = async (name) => {
      const t = THINGS[name];
      if (t.button) { await page.evaluate((want) => [...document.querySelectorAll('.fb-sr button')].find((e) => (e.textContent || '').trim().startsWith(want)).click(), t.button); return; }
      const top = await page.evaluate(() => scrollY); await page.mouse.move(t.x, t.y - top); await page.mouse.click(t.x, t.y - top);
    };
    const second = ['surya', 'floppies'].includes(id); if (second) { await page.evaluate(() => scrollTo(0, 655)); await page.waitForTimeout(700); }
    await press(id);
    if (test === 'double') { await page.waitForTimeout(120); await press(id); await page.waitForTimeout(2500); out.ms = page.url().includes(`=${id}`) || page.url().includes('?') ? 0 : null; out.at = page.url().replace(base, ''); throw null; }
    if (test === 'early') await page.waitForTimeout(350); else await page.waitForTimeout(id === 'zomato' || id === 'surya' ? 4300 : 3200);
    const t0 = Date.now(); await page.keyboard.press('Escape');
    if (test === 'twice') { await page.waitForTimeout(150); await page.keyboard.press('Escape'); }
    let t1 = t0; const other = id === 'snapdeal' ? 'self' : 'snapdeal';
    if (test === 'next') { await page.waitForTimeout(250); t1 = Date.now(); await press(id === 'floppies' ? 'jarvis' : second ? 'floppies' : other); }
    let ms = null;
    for (let i = 0; i < 140; i++) {
      await page.waitForTimeout(30);
      if (page.url() === 'about:blank') break;
      const ok = test === 'next' ? /look=|book=/.test(page.url()) && !page.url().includes(`=${id}`) : !/[?]/.test(page.url()) && await page.evaluate(wide).catch(() => false);
      if (!ok) ms = null; else if (ms !== null) { if (Date.now() - t1 - ms > 1200) break; continue; }
      if (ok) { ms = Date.now() - t1; if (test === 'next') break; }
    }
        out.ms = ms; out.at = page.url().replace(base, '');
  } catch (e) { if (e) out.error = String(e).slice(0, 120); }
  if (errors.length) out.errors = errors;
  console.log(`${out.id.padEnd(9)} ${out.test.padEnd(6)} ${out.ms === null || out.ms === undefined ? 'NEVER' : `${out.ms} ms`} at ${out.at}${out.error ? ` ERROR ${out.error}` : ''}${out.errors ? ` PAGE ERRORS ${out.errors}` : ''}`); await context.close();
}
await browser.close(); clearTimeout(kill);
