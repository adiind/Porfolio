import { expect, test } from '@playwright/test';

// The phone home lays the wall's things on three cutting mats (public/home-flat/mats.css). The wall itself takes no
// taps, so each thing on a mat has to say it does: a real finger tap in its middle must open it.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const THINGS = [
  ['#jobs a.bx-self', /#experience-self$/],
  ['#jobs a.bx-ads', /#experience-snapdeal$/],
  ['.cm[data-vinyl="plum"] a.bx-hcd', /\/work\//],
  ['.cm-own a.cm-rec', /\/work\/sound-youve-been-wearing/],
  ['.cm-own a.cm-bot', /\/work\/bot/],
] as const;

for (const [thing, address] of THINGS) {
  test(`a tap on ${thing} opens it`, async ({ page }) => {
    await page.goto('/home-flat/?tiles=off', { waitUntil: 'load' });
    await expect(page.locator('.cm > canvas')).toHaveCount(3);
    await page.locator('.bx.is-set').waitFor();
    const spot = await page.locator(thing).evaluate(async (node) => {
      node.scrollIntoView({ block: 'center', behavior: 'instant' });
      await new Promise((done) => setTimeout(done, 400));
      const box = node.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    });
    await page.touchscreen.tap(spot.x, spot.y);
    await expect(page).toHaveURL(address);
  });
}

test('the name of each mat is on one line and nothing runs off the side', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/home-flat/', { waitUntil: 'load' });
  await expect(page.locator('.cm > .cm-h')).toHaveText(['Jobs', 'Human-centered design', 'Tinkering']);
  for (const name of await page.locator('.cm > .cm-h').all()) expect((await name.boundingBox())!.height).toBeLessThan(40);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
