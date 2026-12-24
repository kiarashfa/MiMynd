// Leaving and finishing on purpose: the quit button and its question, the browser's Back, "Do not
// count this run", a locked Done and a question before a list is handed in.

import { expect, test, type Page } from '@playwright/test';
import { callSource, serveSource } from '../helpers/source.ts';

test.beforeEach(async ({ page }) => {
  await serveSource(page);
});

/** Moves the clock on at once: ticking through every frame is slower than real time in WebKit. */
async function jump(page: Page, ms: number) {
  await page.clock.fastForward(ms);
  await page.clock.runFor(300);
}
/** Lets a route play to its end: its steps follow one another, so the clock jumps from step to step. */
async function playOut(page: Page) {
  for (let i = 0; i < 24; i++) await page.clock.fastForward(1000);
  await page.clock.runFor(100);
}

const stored = (page: Page, game: string) =>
  callSource<{ r: { ok: boolean } }[]>(page, 'data/results.ts', 'listResults', game);

test('the X asks first, holds the clock, and leaves without saving', async ({ page }) => {
  await page.clock.install();
  await page.goto('games/word-list/');
  await page.getByRole('button', { name: 'Show 10 words' }).click();
  await page.getByRole('button', { name: 'Leave this exercise' }).click();
  const ask = page.getByRole('dialog', { name: 'Leave this exercise?' });
  await expect(ask).toBeVisible();
  // Longer than the whole study time: nothing moves on behind the question.
  await jump(page, 60_000);
  await ask.getByRole('button', { name: 'Keep going' }).click();
  await expect(page.locator('[data-words] li')).toHaveCount(10);

  await page.getByRole('button', { name: 'Leave this exercise' }).click();
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Show 10 words' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Word List' })).toBeFocused();
  expect(await stored(page, 'word-list')).toHaveLength(0);
});

test('Back during a run asks instead of losing it', async ({ page }) => {
  await page.goto('practice/');
  await page.goto('games/read-aloud/');
  await page.getByRole('button', { name: 'Show the passage' }).click();
  await expect(page.getByRole('button', { name: 'Done' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog', { name: 'Leave this exercise?' })).toBeVisible();
  await expect(page).toHaveURL(/games\/read-aloud\/$/);
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Show the passage' })).toBeVisible();
  // The guard is gone with the run: one Back now leaves the page.
  await page.goBack();
  await expect(page).toHaveURL(/practice\/$/);
});

test('Done stays locked until the passage could have been read', async ({ page }) => {
  await page.clock.install();
  await page.goto('games/read-aloud/');
  await page.getByRole('button', { name: 'Show the passage' }).click();
  const done = page.getByRole('button', { name: 'Done' });
  await expect(done).toHaveAttribute('aria-disabled', 'true');
  // Past the moment in which a new button ignores taps.
  await page.waitForTimeout(700);
  await done.click({ force: true });
  await expect(
    page.getByText('Done unlocks once the passage could have been read aloud.'),
  ).toBeVisible();
  expect(await stored(page, 'read-aloud')).toHaveLength(0);
  await jump(page, 200_000);
  await expect(done).not.toHaveAttribute('aria-disabled', 'true');
});

test('"Do not count this run" removes it, and Undo brings it back', async ({ page }) => {
  await page.clock.install();
  await page.goto('games/read-aloud/');
  await page.getByRole('button', { name: 'Show the passage' }).click();
  await jump(page, 200_000);
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('link', { name: 'All exercises' })).toBeVisible();
  await expect.poll(async () => (await stored(page, 'read-aloud')).length).toBe(1);
  await page.getByRole('button', { name: 'Do not count this run' }).click();
  await expect(page.getByText('Your bests and level are unchanged.')).toBeVisible();
  await expect.poll(async () => (await stored(page, 'read-aloud')).length).toBe(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await stored(page, 'read-aloud')).length).toBe(1);
});

test('a puzzle left half done comes back as it was, for every kind', async ({ page }) => {
  // Seven puzzles, each played, left and resumed.
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date('2027-03-15T09:00:00') });
  const kinds = new Set<string>();
  // A week holds every kind.
  for (let day = 15; day <= 21; day++) {
    await page.clock.setSystemTime(new Date(`2027-03-${day}T09:00:00`));
    await page.goto('puzzle/');
    await page.getByRole('button', { name: 'Start' }).click();
    const kind = (await page.getByRole('heading', { level: 2 }).first().textContent()) as string;
    kinds.add(kind.split(' · ')[0] as string);
    await page.getByRole('button', { name: 'Hint' }).click();
    // The route plays on its own clock; let it finish before comparing.
    await playOut(page);
    const board = page.locator('.ex-board');
    const before = await board.innerText();
    await page.getByRole('button', { name: 'Leave this exercise' }).click();
    await page.getByRole('button', { name: 'Leave', exact: true }).click();
    await page.reload();
    await page.getByRole('button', { name: 'Continue the puzzle' }).click();
    await playOut(page);
    // A resumed route has to be shown again, and that is one of its three showings.
    if (before.includes('Route shown 1 of 3'))
      await expect(board).toContainText('Route shown 2 of 3');
    else await expect(board).toHaveText(before, { useInnerText: true });
    await expect(page.locator('.ex-clock')).not.toHaveText('0:00');
  }
  expect(kinds.size).toBeGreaterThanOrEqual(4);
  expect(errors).toEqual([]);
});
