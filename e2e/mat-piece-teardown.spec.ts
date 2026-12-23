import { expect, test, type Page } from '@playwright/test';

/**
 * A mat piece lives only while it is the view (Adi, 2026-12-01: Self's 3D lockbox showed over the Zomato bag's close-up).
 * Self's box is drawn in the same scene as every other piece, so any close-up that is not Self's must take it out of the
 * scene (lib/mat/self/lockboxLayer.ts `present`, called from FlipBookApp's `mode` effect), and a case page must carry
 * nothing of the mat at all. Needs a browser that can draw WebGL 2 (skipped where there is none).
 */

// (the window is set before the page loads: the mat is laid out once for the window it starts in)
test.use({ viewport: { width: 1440, height: 900 } });
// (the three 3D tests one after another: two software-rendered mats at once starve each other's frames, and the pixel checks then time out)
test.describe.configure({ mode: 'serial' });

type SelfProbe = { lockbox: { shown: boolean; ready: Promise<void> } };
const boxShown = (page: Page) => page.evaluate(() => (window as unknown as { __self?: SelfProbe }).__self?.lockbox.shown ?? null);

/**
 * Self's mint box is really on the screen: the share of mint pixels in the strip over its lid (1440 x 900, where the box
 * stands left of the Zomato bag). The `shown` flag alone could be true with nothing drawn.
 */
async function mintShare(page: Page): Promise<number> {
  const png = (await page.screenshot({ clip: { x: 530, y: 262, width: 150, height: 60 } })).toString('base64');
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    let mint = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i + 1] > 70 && px[i + 1] > px[i + 2] && px[i + 1] > px[i] + 40) mint++; // green over blue and red, whatever the light (the mat is blue)
    return mint / (px.length / 4);
  }, png);
}

async function expectMintLid(page: Page) {
  // Give the renderer a frame after the visibility change, then sample the composited page once.
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(await mintShare(page)).toBeGreaterThan(0.15);
}

async function openMat(page: Page) {
  await page.goto('/?debug', { waitUntil: 'domcontentloaded' });
  const canWebGL2 = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
  test.skip(!canWebGL2, 'no WebGL 2 in this browser');
  await page.waitForFunction(() => Boolean((window as unknown as { __self?: SelfProbe }).__self), undefined, { timeout: 60_000 });
  await page.evaluate(() => (window as unknown as { __self: SelfProbe }).__self.lockbox.ready);
  await expect.poll(() => boxShown(page), { timeout: 30_000 }).toBe(true);
}

/** a piece's keyboard button (the mat's list of links, also what a screen reader gets) */
const press = (page: Page, name: RegExp) => page.getByRole('button', { name }).first().evaluate((button) => (button as HTMLButtonElement).click());

async function waitForCloseUp(page: Page) {
  await expect(page.locator('.fb-exit[data-shown="true"]')).toHaveText('Back to the mat', { timeout: 90_000 });
}

for (const [label, name] of [['Zomato', /^Zomato, Senior Product Analyst/], ['Snapdeal', /^Snapdeal, Data Analyst/]] as const) {
  test(`mat: Self's box is out of the scene in the ${label} close-up and back after`, async ({ page }) => {
    test.setTimeout(390_000);
    await openMat(page);
    await press(page, name);
    await expect(page).toHaveURL(/\?look=/, { timeout: 30_000 });
    await waitForCloseUp(page);
    await expect.poll(() => boxShown(page), { timeout: 20_000 }).toBe(false);
    await page.goBack();
    await expect.poll(() => boxShown(page), { timeout: 100_000, intervals: [1000] }).toBe(true);
    await expectMintLid(page);
  });
}

test("mat: Self's box stays while its own vault is the view", async ({ page }) => {
  test.setTimeout(210_000);
  await openMat(page);
  await expectMintLid(page);
  await press(page, /^Self, AI Product Manager intern/);
  await expect(page).toHaveURL(/\?look=self/, { timeout: 30_000 });
  await page.waitForTimeout(1500);
  expect(await boxShown(page)).toBe(true);
});

for (const path of ['/experience/zomato', '/work/familysync-jpmorgan']) {
  test(`${path}: nothing of the mat is on the page`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('dialog').first()).toBeVisible({ timeout: 30_000 });
    expect(await page.locator('canvas.fb-canvas, #self-vault, #self-vault-scene').count()).toBe(0);
    expect(await page.evaluate(() => document.body.className)).toBe('');
  });
}

/**
 * A visitor who does not wait (2026-12-23). Closing takes a moment, and a second Escape in it used to be a second step
 * Back: out of the site. And Escape while a piece was still opening was dropped.
 */
test('mat: a second Escape stays on the site, and Escape in the middle of an open closes it', async ({ page }) => {
  test.setTimeout(240_000);
  await openMat(page);
  const home = new URL(page.url()).pathname;
  const steps = await page.evaluate(() => history.length);
  for (const wait of [2500, 150]) {
    await press(page, /^Zomato, Senior Product Analyst/);
    await expect(page).toHaveURL(/\?look=/);
    await page.waitForTimeout(wait);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1500);
    await expect(page).not.toHaveURL(/look=/);
    expect(new URL(page.url()).pathname).toBe(home);
    await expect.poll(() => boxShown(page), { timeout: 30_000 }).toBe(true);
  }
  // one open is one step: closing leaves it ahead, and Forward opens it again
  expect(await page.evaluate(() => history.length)).toBe(steps + 1);
  await page.goForward();
  await expect(page).toHaveURL(/\?look=/);
  await expect.poll(() => boxShown(page), { timeout: 20_000 }).toBe(false);
});
