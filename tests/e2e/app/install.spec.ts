// Where MiMynd shows installing (the shared offline suite tests the behavior itself): one more row of
// the avatar menu, on a computer and on a phone.
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import fa from '../../../src/i18n/fa.ts';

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
    // With its name, like the other rows, not only the icon.
    expect((await item.getByText('Install app').boundingBox())!.width).toBeGreaterThan(40);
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

test('without an offer from the browser the menu has no install row', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'an iPhone can always install');
  await page.goto('./');
  await page.locator('[data-menu-button]').click();
  await expect(page.locator('#me-menu .menu-links a').first()).toBeVisible();
  await expect(page.locator('[data-install-slot]')).toBeHidden();
  await expect(page.locator('[data-install-box]')).toBeHidden();
});

test.describe('on an iPhone, in Persian', () => {
  test.use({
    viewport: { width: 390, height: 664 },
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });
  test('the row and the way to install are in Persian', async ({ page }) => {
    await page.goto('fa/');
    await page.locator('[data-menu-button]').click();
    const row = page
      .locator('#me-menu')
      .getByRole('button', { name: fa['install.title'] as string });
    await expect(row).toBeVisible();
    await expect(page.locator('[data-install-box]')).toHaveCount(1);
    await row.click();
    // The name stands beside the icon, and the hint opens inside the screen.
    expect(
      (await row.getByText(fa['install.title'] as string).boundingBox())!.width,
    ).toBeGreaterThan(40);
    const hint = page.getByText(fa['install.hint'] as string);
    await expect
      .poll(async () => {
        const box = (await hint.boundingBox())!;
        return box.y + box.height;
      })
      .toBeLessThanOrEqual(664.5);
  });
});
