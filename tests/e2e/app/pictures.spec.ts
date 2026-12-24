// Picture Recall and the famous faces of Name and Face in the built site. The sister sites and
// TMDB's image server are not part of the test server, so they are either missing (the offline
// path) or stubbed with a local picture.

import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { callSource, serveSource } from '../helpers/source.ts';

test.describe.configure({ timeout: 120_000 });

const STUB = fs.readFileSync(
  path.resolve(
    'public/images/recall/food',
    fs.readdirSync('public/images/recall/food')[0] as string,
  ),
);

test.beforeEach(async ({ page }) => {
  await serveSource(page);
});

async function playPictures(page: Page, wrongPicks: number) {
  await page.getByRole('button', { name: 'Show the pictures' }).click();
  await expect(page.getByRole('heading', { name: /Remember these 4 pictures/ })).toBeVisible();
  const studied = await page
    .locator('[data-studied]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-studied') as string));
  expect(studied).toHaveLength(4);
  const sources = await page
    .locator('[data-studied] img')
    .evaluateAll((els) => els.map((e) => e.getAttribute('src') as string));
  await page.getByRole('button', { name: 'I am ready' }).click();
  await expect(page.locator('[data-pick]')).toHaveCount(8);
  for (const id of studied.slice(wrongPicks)) await page.locator(`[data-pick="${id}"]`).click();
  const fresh = await page
    .locator('[data-pick][aria-pressed="false"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-pick') as string));
  const wrong = fresh.filter((id) => !studied.includes(id));
  for (const id of wrong.slice(0, wrongPicks)) await page.locator(`[data-pick="${id}"]`).click();
  // Four is the limit: one more tap changes nothing.
  await page.locator(`[data-pick="${wrong[wrongPicks]}"]`).click();
  await expect(page.getByText('4 of 4 picked')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: `Pictures found: ${4 - wrongPicks} of 4` }),
  ).toBeVisible();
  return sources;
}

test('Picture Recall falls back to the pictures kept on the device', async ({ page }) => {
  await page.goto('games/picture-recall/');
  await page.getByText('Cars', { exact: true }).click();
  const sources = await playPictures(page, 1);
  expect(sources.every((s) => s.includes('/MiMynd/images/recall/cars/'))).toBe(true);
  await expect(page.getByText('1 new picture picked by mistake')).toBeVisible();
  await expect(page.getByText(/No connection, so this round used the pictures kept/)).toBeVisible();
  await page.getByText('Picture credits').click();
  const credits = page.locator('details a');
  await expect(credits).toHaveCount(8);
  expect(await credits.first().getAttribute('href')).toMatch(/^\/Markey\/cars\//);

  const stored = await callSource<{ r: { c: { t: string; l: number; o?: number }; m: object } }[]>(
    page,
    'data/results.ts',
    'listResults',
    'picture-recall',
  );
  expect(stored.map((s) => [s.r.c.t, s.r.c.l, s.r.c.o, s.r.m])).toEqual([
    ['cars', 1, 1, { h: 3, fa: 1, k: 4 }],
  ]);
});

test('Picture Recall uses the sister sites when they answer', async ({ page }) => {
  await page.route(/\/(Xefy|eXir|Markey)\/images\//, (route) =>
    route.fulfill({ contentType: 'image/webp', body: STUB }),
  );
  await page.goto('games/picture-recall/');
  await page.getByText('Food', { exact: true }).click();
  const sources = await playPictures(page, 0);
  expect(sources.every((s) => s.startsWith('/Xefy/images/recipes/'))).toBe(true);
  await expect(page.getByText(/No connection/)).toHaveCount(0);
});

test('famous faces: pick, type, do not know, with the TMDB notice', async ({ page }) => {
  test.skip(
    !fs.existsSync('public/images/tmdb.svg'),
    'famous faces are offered once the TMDB logo is in place',
  );
  await page.route('https://image.tmdb.org/**', (route) =>
    route.fulfill({ contentType: 'image/webp', body: STUB }),
  );
  await page.goto('games/name-face/');
  await page.getByText('Famous faces', { exact: true }).click();
  await expect(page.getByText(/uses TMDB and the TMDB APIs but is not endorsed/)).toBeVisible();
  // The logo keeps its small size, so nothing pushes the page sideways on a phone.
  const logo = await page.locator('img.tmdb-logo').boundingBox();
  expect(logo?.height ?? 0).toBeLessThanOrEqual(17);
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Show 6 famous faces' }).click();

  const people = JSON.parse(fs.readFileSync('src/content/people/tmdb.json', 'utf8')).people as {
    id: number;
    name: string;
  }[];
  const nameOf = async () => {
    const id = Number(await page.locator('[data-person]').getAttribute('data-person'));
    return people.find((p) => p.id === id)?.name as string;
  };
  for (let i = 0; i < 6; i++) {
    await expect(page.getByText(`Name · ${i + 1} of 6`)).toBeVisible();
    const name = await nameOf();
    if (i === 0)
      await page.getByRole('group', { name: 'Names' }).getByRole('button', { name }).click();
    else if (i === 1) {
      await page.getByRole('button', { name: 'Type the name instead' }).click();
      await page.getByLabel('Type the name').fill(name.split(' ').at(-1) as string);
      await page.keyboard.press('Enter');
    } else await page.getByRole('button', { name: 'I do not know this person' }).click();
    await expect(page.locator('[data-feedback]')).toContainText(name);
    await page.getByRole('button', { name: i < 5 ? 'Next face' : 'See how you did' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Names right: 2 of 2' })).toBeVisible();
  await expect(page.getByText('4 people you did not know, not counted')).toBeVisible();
  // The summary shows small photos in one line, not the large ones of the questions.
  const photos = await page
    .locator('.ex-review img')
    .evaluateAll((all) => all.map((img) => img.getBoundingClientRect()).map((r) => [r.x, r.width]));
  expect(photos).toHaveLength(6);
  for (const [x, width] of photos) {
    expect(width).toBe(56);
    expect(x).toBe(photos[0]![0]);
  }
});

test('famous faces are not offered without a connection to their photos', async ({ page }) => {
  test.skip(
    !fs.existsSync('public/images/tmdb.svg'),
    'famous faces are offered once the TMDB logo is in place',
  );
  await page.route('https://image.tmdb.org/**', (route) => route.abort());
  await page.goto('games/name-face/');
  await page.getByText('Famous faces', { exact: true }).click();
  await page.getByRole('button', { name: 'Show 6 famous faces' }).click();
  await expect(page.getByText(/Famous faces need a connection/)).toBeVisible();
  await page.getByText('New people', { exact: true }).click();
  await expect(page.getByRole('button', { name: /Meet \d people/ })).toBeVisible();
});

test('a double tap on "I am ready" does not hand in an empty answer', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('games/picture-recall/');
  await page.getByRole('button', { name: 'Show the pictures' }).click();
  const ready = page.getByRole('button', { name: 'I am ready' });
  await expect(ready).toBeVisible();
  // Past the moment in which a new button ignores taps.
  await page.waitForTimeout(700);
  const box = (await ready.boundingBox()) as {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.mouse.click(...at);
  await expect(page.locator('[data-pick]')).toHaveCount(8);
  await page.mouse.click(...at);
  await expect(page.locator('[data-pick]')).toHaveCount(8);
  await expect(page.getByRole('heading', { name: /Pictures found/ })).toHaveCount(0);
});

test('leaving while the pictures load: the question stays, and the round does not begin', async ({
  page,
}) => {
  await page.route(/\.webp$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue().catch(() => {});
  });
  await page.goto('games/picture-recall/');
  await page.getByRole('button', { name: 'Show the pictures' }).click();
  await page.getByRole('button', { name: 'Leave this exercise' }).click();
  const question = page.getByRole('dialog', { name: 'Leave this exercise?' });
  await expect(question).toBeVisible();
  await page.waitForTimeout(4500);
  await expect(question).toBeVisible();
  await question.getByRole('button', { name: 'Keep going' }).click();
  await expect(page.getByText(/^Remember these/)).toBeVisible();

  // Left for good while it loads: the start screen stays.
  await page.reload();
  await page.getByRole('button', { name: 'Show the pictures' }).click();
  await page.getByRole('button', { name: 'Leave this exercise' }).click();
  await question.getByRole('button', { name: 'Leave', exact: true }).click();
  await page.waitForTimeout(4500);
  await expect(page.getByRole('button', { name: 'Show the pictures' })).toBeVisible();
});
