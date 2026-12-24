// The Persian pages: their own address and direction, links that stay in the language, Persian
// digits on screen and from the keyboard, and results that remember the language.

import { expect, test, type Page } from '@playwright/test';
import { callSource, serveSource } from '../helpers/source.ts';

const stored = (page: Page, game: string) =>
  callSource<{ r: { c: Record<string, unknown> } }[]>(page, 'data/results.ts', 'listResults', game);

test('Persian pages read from right to left and keep to their language', async ({ page }) => {
  await page.goto('fa/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('[data-today]')).toHaveText(/[۰-۹]/);
  const links = await page
    .locator('header a, main a, footer a, .bottom-tabs a')
    .evaluateAll((all) => all.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
  expect(links.length).toBeGreaterThan(5);
  for (const link of links) expect(link).toContain('/MiMynd/fa/');
});

test('English pages load no Persian', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  for (const path of ['./', 'practice/', 'games/read-aloud/']) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await page.waitForLoadState('load');
  }
  expect(asked.filter((url) => /\/messages\/|\/fa\//.test(url))).toEqual([]);
});

test('Speed Math shows Persian digits and takes them from the keyboard', async ({ page }) => {
  await page.goto('fa/games/speed-math/');
  await page.locator('.ex-start').click();
  const current = page.locator('[data-current]');
  await expect(current).toBeVisible({ timeout: 8000 });
  await expect(current).toHaveText(/[۰-۹]/);
  await expect(current).not.toHaveText(/[0-9]/);
  const { a, b, op } = await current.evaluate((el) => ({ ...(el as HTMLElement).dataset }));
  const sum = { '+': Number(a) + Number(b), '-': Number(a) - Number(b) }[op ?? '+'];
  await page.evaluate((digits) => {
    for (const d of digits)
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: String.fromCharCode(0x06f0 + Number(d)) }),
      );
  }, String(sum));
  await expect(page.locator('.ex-count').first()).toHaveText(/۲/);
});

test('a reading is stored under the language of its passage', async ({ page }) => {
  await serveSource(page);
  await page.clock.install();
  await page.goto('games/read-aloud/');
  await page.getByRole('button', { name: 'Show the passage' }).click();
  await expect(page.getByRole('button', { name: 'Done' })).toBeVisible();
  await page.clock.fastForward(90_000);
  await page.getByRole('button', { name: 'Done' }).click();
  await expect.poll(async () => (await stored(page, 'read-aloud')).length).toBe(1);
  expect((await stored(page, 'read-aloud'))[0]!.r.c).not.toHaveProperty('lg');
});
