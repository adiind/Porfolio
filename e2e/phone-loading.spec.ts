import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' });

const overlays = [
  { name: 'Self story', trigger: '.bx-self', data: '**/data/self-story.json', content: '.self-story-card', hash: '#experience-self' },
  { name: 'profile', trigger: '.bx-me', data: '**/data/mat-profile.json', content: '.profile-skills li', hash: '#profile' },
];

for (const overlay of overlays) {
  test(`${overlay.name} opens while loading and stays closed after Back`, async ({ page }) => {
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route(overlay.data, async route => {
      await gate;
      await route.continue();
    });
    await page.goto('/home-flat/');
    const opener = page.locator(overlay.trigger);
    const requested = page.waitForRequest(overlay.data);
    await opener.click();
    await requested;
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('status')).toContainText('Loading');
    await expect(dialog.getByRole('button', { name: /Back from/ })).toBeFocused();
    expect(await dialog.getByRole('status').evaluate(el => getComputedStyle(el, '::before').animationName)).toBe('none');

    await dialog.getByRole('button', { name: /Back from/ }).click();
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
    const finished = page.waitForResponse(overlay.data);
    release();
    await finished;
    await expect(dialog).toHaveCount(0);
    await page.goForward();
    await expect(page).toHaveURL(url => url.hash === overlay.hash);
    await expect(dialog.locator(overlay.content).first()).toBeVisible();
    await expect(dialog.getByRole('status')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test(`${overlay.name} supports retry on a direct link`, async ({ page }) => {
    await page.route(overlay.data, route => route.fulfill({ status: 503, body: '' }), { times: 1 });
    await page.goto('/home-flat/' + overlay.hash);
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Try again' }).click();
    await expect(dialog.locator(overlay.content).first()).toBeVisible();
    await expect(dialog.getByRole('status')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(url => url.pathname === '/home-flat/' && !url.hash);
    await expect(dialog).toHaveCount(0);
  });
}
