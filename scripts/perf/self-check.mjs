// Self's lockbox on the home, end to end, headless: a real click on the box plays into the vault, Back returns.
//   node scripts/perf/self-check.mjs [base] [outDir] [scale]
import { launch } from './launch.mjs';
const base = (process.argv[2] ?? 'http://127.0.0.1:4731').replace(/\/$/, '');
const out = process.argv[3] ?? null;
const scale = Number(process.argv[4] ?? 1);
const browser = await launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: scale })).newPage();
const errs = []; page.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200))); page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
const shot = async (name) => { if (out) await page.screenshot({ path: `${out}/${name}.png` }); };
const state = () => page.evaluate(() => ({ url: location.pathname + location.search, stage: document.querySelector('.fb-root')?.dataset.stage, at: document.getElementById('self-vault')?.dataset.at, opacity: getComputedStyle(document.getElementById('self-vault')).opacity, transform: document.querySelector('.fb-canvas')?.style.transform || '' }));
await page.goto(`${base}/`);
await page.waitForSelector('.fb-root[data-lit="true"]', { timeout: 60000 });
await page.waitForTimeout(4500);
await shot('1-home');
const box = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim().startsWith('Self')); return b ? 'button ok' : 'NO BUTTON'; });
console.log(box);
// a real click on the box (its middle on the 1440 by 900 drawing)
await page.mouse.move(609, 351); await page.waitForTimeout(300);
console.log('cursor over box:', await page.evaluate(() => getComputedStyle(document.querySelector('.fb-canvas')).cursor));
await page.mouse.click(609, 351);
for (const ms of [300, 600, 350, 650]) { await page.waitForTimeout(ms); await shot(`2-play-${ms}`); }
await page.waitForTimeout(1800);
console.log('after click:', JSON.stringify(await state()));
await shot('3-vault');
await page.keyboard.press('Escape'); await page.waitForTimeout(900);
console.log('after Escape:', JSON.stringify(await state()));
await shot('4-back');
// the keyboard's button, then the Back pill
await page.evaluate(() => [...document.querySelectorAll('button')].find((e) => e.textContent.trim().startsWith('Self')).click());
await page.waitForTimeout(3600);
console.log('after button:', JSON.stringify(await state()), '| focus:', await page.evaluate(() => document.activeElement?.id));
await page.click('#self-vault-back'); await page.waitForTimeout(900);
console.log('after Back pill:', JSON.stringify(await state()));
await page.goForward(); await page.waitForTimeout(3600);
console.log('after Forward:', JSON.stringify(await state()));
await page.goBack(); await page.waitForTimeout(900);
console.log('after browser Back:', JSON.stringify(await state()));
// another thing still opens after it
await page.evaluate(() => [...document.querySelectorAll('button')].find((e) => e.textContent.trim().startsWith('Zomato')).click());
await page.waitForTimeout(3500);
console.log('Zomato after:', JSON.stringify(await state()));
await shot('5-zomato-after');
console.log('errors', JSON.stringify(errs)); await browser.close();
