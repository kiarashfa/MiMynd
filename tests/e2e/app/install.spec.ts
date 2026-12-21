// Where MiMynd shows installing (the shared offline suite tests the behavior itself): one more row of
// the avatar menu, on a computer and on a phone.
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

test('on a computer, installing is one more row of the avatar menu', async ({ page }) => {
  await page.goto('./');
  await offerInstall(page);
  await page.locator('[data-menu-button]').click();
  const item = page.locator('#me-menu [data-install]');
  await expect(item).toBeVisible();
  const [mine, other] = await Promise.all([
    item.boundingBox(),
    page.locator('#me-menu .menu-links a').first().boundingBox(),
  ]);
  // as high and as wide as the other rows, and below them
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

  test('installing is a row of the avatar sheet', async ({ page }) => {
    await page.goto('./');
    await offerInstall(page);
    await page.locator('[data-menu-button]').click();
    const item = page.locator('#me-menu [data-install]');
    await expect(item).toBeVisible();
    const box = await item.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(48);
  });

  test('the update note sits above the tab bar', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('[data-update]')!.hidden = false;
    });
    const [note, tabs] = await Promise.all([
      page.locator('[data-update]').boundingBox(),
      page.locator('nav.bottom-tabs').boundingBox(),
    ]);
    expect(note!.y + note!.height).toBeLessThanOrEqual(tabs!.y);
  });
});
