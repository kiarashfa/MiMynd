// Where MiMynd shows installing (the shared offline suite tests the behavior itself): one more item in
// the sidebar on a computer, a circle beside the profile circle on a phone.
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

async function offerInstall(page: Page) {
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
    };
    event.prompt = async () => {
      (window as unknown as { prompted: boolean }).prompted = true;
    };
    window.dispatchEvent(event);
  });
}

test('on a computer, installing is one more item of the sidebar menu', async ({ page }) => {
  await page.goto('./');
  await offerInstall(page);
  const item = page.locator('aside [data-install]');
  await expect(item).toBeVisible();
  const [mine, other] = await Promise.all([
    item.boundingBox(),
    page.locator('aside nav ul li a').first().boundingBox(),
  ]);
  // as high and as wide as the other items, and below them
  expect(mine!.height).toBeCloseTo(other!.height, 0);
  expect(mine!.width).toBeCloseTo(other!.width, 0);
  expect(mine!.y).toBeGreaterThan(other!.y);
  await item.click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { prompted?: boolean }).prompted))
    .toBe(true);
  await expect(item).toBeHidden();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('installing is a circle beside the profile circle, not in the middle', async ({ page }) => {
    await page.goto('./');
    await offerInstall(page);
    const button = page.locator('header [data-install]');
    await expect(button).toBeVisible();
    const [mine, profile] = await Promise.all([
      button.boundingBox(),
      page.locator('header a[aria-label]').boundingBox(),
    ]);
    expect(mine!.width).toBeCloseTo(36, 0);
    expect(mine!.x + mine!.width).toBeLessThan(profile!.x);
    expect(profile!.x - (mine!.x + mine!.width)).toBeLessThan(20);
    expect(mine!.x).toBeGreaterThan(390 / 2);
  });

  test('the update note sits above the tab bar', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('[data-update]')!.hidden = false;
    });
    const [note, tabs] = await Promise.all([
      page.locator('[data-update]').boundingBox(),
      page.locator('nav.fixed, nav[class*="fixed"]').first().boundingBox(),
    ]);
    expect(note!.y + note!.height).toBeLessThanOrEqual(tabs!.y);
  });
});
