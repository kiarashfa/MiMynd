// Advanced options in the built site: off until switched on, one Customize row per exercise, and
// rounds set up by hand that are stored as practice only.

import { expect, test, type Page } from '@playwright/test';
import { callSource, serveSource } from '../helpers/source.ts';

test.beforeEach(async ({ page }) => {
  await serveSource(page);
});

async function switchOn(page: Page) {
  await page.goto('games/speed-math/');
  await callSource(page, 'data/settings.ts', 'saveSetting', 'advanced', 'on');
}

const stored = (page: Page, game: string) =>
  callSource<{ r: { ok: boolean; c: { cu?: number } } }[]>(
    page,
    'data/results.ts',
    'listResults',
    game,
  );

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Customize' });

test('no Customize row until Advanced options is switched on', async ({ page }) => {
  await page.goto('games/speed-math/');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Customize/ })).toHaveCount(0);
  await switchOn(page);
  await page.reload();
  await expect(page.getByRole('button', { name: /Customize.*Automatic/ })).toBeVisible();
});

test('a minus-only worksheet is a practice round that changes no record', async ({ page }) => {
  await switchOn(page);
  await page.reload();
  await page.getByText('10', { exact: true }).click();
  await page.getByRole('button', { name: /Customize/ }).click();
  await sheet(page).getByText('−', { exact: true }).click();
  await sheet(page).getByText('+', { exact: true }).click();
  await sheet(page).getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('Practice round: − only.')).toBeVisible();
  await page.getByRole('button', { name: 'Start practice round' }).click();
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`${i + 1} of 10`, { exact: true })).toBeVisible({ timeout: 6000 });
    const el = page.locator('[data-current]');
    expect(await el.getAttribute('data-op')).toBe('-');
    const answer =
      Number(await el.getAttribute('data-a')) - Number(await el.getAttribute('data-b'));
    await page.waitForTimeout(320);
    await page.keyboard.type(String(answer));
  }
  await expect(page.getByText('Practice only: your bests and level are unchanged.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Do not count this run' })).toHaveCount(0);
  await expect.poll(async () => (await stored(page, 'speed-math')).length).toBe(1);
  const [result] = await stored(page, 'speed-math');
  expect(result?.r).toMatchObject({ ok: false, c: { cu: 1 } });
});

test('automatic comes back with one tap, and nothing is remembered', async ({ page }) => {
  await switchOn(page);
  await page.goto('games/word-list/');
  await page.getByRole('button', { name: /Customize/ }).click();
  await sheet(page).getByText('8 s', { exact: true }).click();
  await sheet(page).getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: /Customize.*Changed/ })).toBeVisible();
  await page.getByRole('button', { name: 'Use automatic' }).first().click();
  await expect(page.getByRole('button', { name: /Customize.*Automatic/ })).toBeVisible();

  await page.getByRole('button', { name: /Customize/ }).click();
  await sheet(page).getByText('8 s', { exact: true }).click();
  await sheet(page).getByRole('button', { name: 'Done' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: /Customize.*Automatic/ })).toBeVisible();
});

test('every exercise has a sheet, and each starts a practice round without errors', async ({
  page,
}) => {
  // Eleven exercises, each opened, started and left.
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await switchOn(page);
  // For each exercise: one choice that differs from automatic, by its text.
  const picks: [string, string][] = [
    ['speed-math', '×'],
    ['read-aloud', '3'],
    ['n-back', '3'],
    ['spatial-span', 'Backward'],
    ['word-list', '2 s'],
    ['name-face', '10 s'],
    ['picture-recall', '8'],
    ['go-no-go', '60'],
    ['trail-making', 'Part B'],
    ['visual-search', '20'],
    ['rule-switch', '50%'],
  ];
  for (const [game, pick] of picks) {
    await page.goto(`games/${game}/`);
    await page.getByRole('button', { name: /Customize/ }).click();
    await sheet(page).getByText(pick, { exact: true }).first().click();
    await sheet(page).getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText(/^Practice round: /), game).toBeVisible();
    await page
      .getByRole('button', { name: /^(Start practice round)$/ })
      .first()
      .click();
    await expect(page.getByRole('button', { name: 'Leave this exercise' }), game).toBeVisible();
    await page.getByRole('button', { name: 'Leave this exercise' }).click();
    await page.getByRole('button', { name: 'Leave', exact: true }).click();
  }
  expect(errors).toEqual([]);
});

test('the daily plan stays automatic', async ({ page }) => {
  await switchOn(page);
  await page.goto('play/');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Customize/ })).toHaveCount(0);
});
