import { expect, test, type Page } from '@playwright/test';

/**
 * A mat piece lives only while it is the view (Adi, 2026-12-01: Self's 3D lockbox showed over the Zomato bag's close-up).
 * Self's box is drawn in the same scene as every other piece, so any close-up that is not Self's must take it out of the
 * scene (lib/mat/self/lockboxLayer.ts `present`, called from FlipBookApp's `mode` effect), and a case page must carry
 * nothing of the mat at all. Needs a browser that can draw WebGL 2 (skipped where there is none).
 */

type SelfProbe = { lockbox: { shown: boolean; ready: Promise<void> } };
const boxShown = (page: Page) => page.evaluate(() => (window as unknown as { __self?: SelfProbe }).__self?.lockbox.shown ?? null);

async function openMat(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?debug', { waitUntil: 'domcontentloaded' });
  const canWebGL2 = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
  test.skip(!canWebGL2, 'no WebGL 2 in this browser');
  await page.waitForFunction(() => Boolean((window as unknown as { __self?: SelfProbe }).__self), undefined, { timeout: 60_000 });
  await page.evaluate(() => (window as unknown as { __self: SelfProbe }).__self.lockbox.ready);
  await expect.poll(() => boxShown(page), { timeout: 30_000 }).toBe(true);
}

/** a piece's keyboard button (the mat's list of links, also what a screen reader gets) */
const press = (page: Page, name: RegExp) => page.getByRole('button', { name }).first().evaluate((button) => (button as HTMLButtonElement).click());

for (const [label, name] of [['Zomato', /^Zomato, Senior Product Analyst/], ['Snapdeal', /^Snapdeal, Data Analyst/]] as const) {
  test(`mat: Self's box is out of the scene in the ${label} close-up and back after`, async ({ page }) => {
    test.setTimeout(120_000);
    await openMat(page);
    await press(page, name);
    await expect(page).toHaveURL(/\?look=/);
    await expect.poll(() => boxShown(page), { timeout: 20_000 }).toBe(false);
    await page.goBack();
    await expect.poll(() => boxShown(page), { timeout: 30_000 }).toBe(true);
  });
}

test("mat: Self's box stays while its own vault is the view", async ({ page }) => {
  test.setTimeout(120_000);
  await openMat(page);
  await press(page, /^Self, AI Product Manager intern/);
  await expect(page).toHaveURL(/\?look=self/);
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
