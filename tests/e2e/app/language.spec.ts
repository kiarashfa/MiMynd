// The Persian pages: their own address and direction, links that stay in the language, Persian
// digits on screen and from the keyboard, and results that remember the language.

import { expect, test, type Page } from '@playwright/test';
import { puzzleFor } from '../../../src/engine/puzzle/daily.ts';
import { makePattern } from '../../../src/engine/puzzle/pattern.ts';
import { digits } from '../../../src/i18n/digits.ts';
import { callSource, seedProfile, serveSource } from '../helpers/source.ts';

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

test('the Persian pages carry the Persian name and fonts, English pages load neither', async ({
  page,
}) => {
  const fonts: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'font') fonts.push(r.url());
  });
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('header a').first()).toHaveText('MiMynd');
  expect(fonts.filter((url) => /estedad|lalezar/.test(url))).toEqual([]);

  await page.goto('fa/');
  await expect(page.locator('header a').first()).toHaveText('ذهن من');
  await page.evaluate(() => document.fonts.ready);
  expect(fonts.some((url) => url.includes('estedad-arabic'))).toBe(true);
  expect(fonts.some((url) => url.includes('lalezar-arabic'))).toBe(true);
  // Joined letters: no element may space them out.
  const spaced = await page
    .locator('header *, main *')
    .evaluateAll(
      (all) =>
        all.filter(
          (el) =>
            getComputedStyle(el).letterSpacing !== 'normal' &&
            getComputedStyle(el).letterSpacing !== '0px',
        ).length,
    );
  expect(spaced).toBe(0);
});

test('sums, keypad and boards keep their places in Persian, arrows turn around', async ({
  page,
}) => {
  await page.goto('fa/games/speed-math/');
  const back = page.locator('.ex-back .icon').first();
  await expect(back).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)');
  await page.locator('.ex-start').click();
  await expect(page.locator('[data-current]')).toBeVisible({ timeout: 8000 });
  await expect(page.locator('[data-current]')).toHaveCSS('direction', 'ltr');
  await expect(page.locator('.keypad')).toHaveCSS('direction', 'ltr');

  await page.goto('fa/games/trail-making/');
  await page.locator('.ex-start').click();
  await expect(page.locator('.node').first()).toBeVisible({ timeout: 8000 });
  for (const text of await page.locator('.node').allTextContents())
    expect(text.trim()).toMatch(/^[۰-۹]+$/);

  await page.goto('fa/games/rule-switch/');
  await page.locator('.ex-start').click();
  const no = page.locator('[data-answer="no"]');
  await expect(no).toBeVisible({ timeout: 8000 });
  const [left, right] = [
    await no.boundingBox(),
    await page.locator('[data-answer="yes"]').boundingBox(),
  ];
  expect(left!.x).toBeLessThan(right!.x);
});

test('the digits can be switched to 0 to 9 in Persian, and English has no such setting', async ({
  page,
}) => {
  await serveSource(page);
  await seedProfile(page);
  await page.goto('user/?section=appearance');
  await expect(page.locator('input[name="u-theme"]').first()).toBeAttached();
  await expect(page.locator('input[name="u-digits"]')).toHaveCount(0);

  await page.goto('fa/user/?section=appearance');
  const latin = page.locator('label', { has: page.locator('input[name="u-digits"]') }).nth(1);
  await latin.click();
  await expect(page.locator('html')).toHaveAttribute('data-digits', 'latin');

  // Numbers built into the page, worked out in the browser, and the date.
  await page.goto('fa/practice/');
  await expect(page.locator('[data-count]')).toHaveText(/13/);
  await page.goto('fa/');
  await expect(page.locator('[data-today]')).toHaveText(/[0-9]/);
  await expect(page.locator('[data-today]')).not.toHaveText(/[۰-۹]/);
  await expect(page.locator('main')).not.toHaveText(/[۰-۹]/);
});

test('Number Pattern is solved with Persian digits', async ({ page }) => {
  await serveSource(page);
  const day = '2027-03-17';
  await page.clock.install({ time: new Date(`${day}T09:00:00`) });
  await page.goto('fa/puzzle/');
  await page.locator('main .btn-primary').first().click();
  for (const [i, s] of makePattern(puzzleFor(day).seed, false).entries()) {
    await page.locator(`#pt-${i}`).fill(digits(s.next, 'fa'));
    await expect(page.locator(`#pt-${i}`)).toHaveValue(digits(s.next, 'fa'));
  }
  await page.locator('main button[type="submit"]').click();
  await expect
    .poll(() => callSource<{ p: { ok: boolean } }[]>(page, 'data/puzzles.ts', 'listPuzzles'))
    .toMatchObject([{ p: { ok: true } }]);
});
