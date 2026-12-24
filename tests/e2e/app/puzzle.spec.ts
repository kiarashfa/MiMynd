// The daily puzzle in the built site: each kind solved the way a person would, with the result,
// the share line, the archive and the Home card. The engine tells the test the answers.

import { expect, test, type Page } from '@playwright/test';
import { puzzleFor } from '../../../src/engine/puzzle/daily.ts';
import { makePath } from '../../../src/engine/puzzle/path.ts';
import { makePattern } from '../../../src/engine/puzzle/pattern.ts';
import { makeSudoku } from '../../../src/engine/puzzle/sudoku.ts';
import { makeTarget, solveTarget } from '../../../src/engine/puzzle/target.ts';
import { callSource, serveSource } from '../helpers/source.ts';

test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ page }) => {
  await serveSource(page);
});

async function openOn(page: Page, day: string) {
  await page.clock.install({ time: new Date(`${day}T09:00:00`) });
  await page.goto('puzzle/');
  await page.getByRole('button', { name: 'Start the puzzle' }).click();
}

async function stored(page: Page) {
  return callSource<{ p: { d: string; k: string; ok: boolean; h: number; m: number } }[]>(
    page,
    'data/puzzles.ts',
    'listPuzzles',
  );
}

test('Make the Target: combine numbers to reach the target, then share', async ({ page }) => {
  const day = '2027-03-15';
  await openOn(page, day);
  const p = makeTarget(puzzleFor(day).seed, false);
  await expect(page.locator('[data-target]')).toHaveText(String(p.target));
  const sym = { '+': 'plus', '-': 'minus', x: 'times' } as const;
  for (const step of solveTarget(p) ?? []) {
    const a = page.locator(`[data-tile="${step.a}"]`).first();
    await a.click();
    await page.getByRole('button', { name: sym[step.op], exact: true }).click();
    await page.locator(`[data-tile="${step.b}"]:not([aria-pressed="true"])`).first().click();
  }
  await expect(page.getByRole('heading', { name: 'Solved' })).toBeVisible();
  await expect(page.locator('[data-share]')).toHaveText(
    /^MiMynd puzzle 2027-03-15: solved in \d+:\d\d$/,
  );
  const [result] = await stored(page);
  expect(result?.p).toMatchObject({ d: day, k: 'target', ok: true, h: 0 });
});

test('Mini Sudoku: a slip shows as a clash, then the grid is solved', async ({ page }) => {
  const day = '2027-03-16';
  await openOn(page, day);
  const s = makeSudoku(puzzleFor(day).seed, 4);
  const empty = s.puzzle.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  const first = empty[0] as number;
  const clash = s.solution.find(
    (_, i) => i !== first && s.puzzle[i] && Math.floor(i / 4) === Math.floor(first / 4),
  );
  if (clash) {
    await page.locator(`[data-cell="${first}"]`).click();
    await page.keyboard.press(String(clash));
    await expect(page.locator(`[data-cell="${first}"]`)).toHaveClass(/clash/);
  }
  for (const i of empty) {
    await page.locator(`[data-cell="${i}"]`).click();
    await page.keyboard.press(String(s.solution[i]));
  }
  await expect(page.getByRole('heading', { name: 'Solved' })).toBeVisible();
  const [result] = await stored(page);
  expect(result?.p).toMatchObject({ d: day, k: 'sudoku4', ok: true, m: clash ? 1 : 0 });
});

test('Number Pattern: a hint names a rule, a wrong answer can be fixed', async ({ page }) => {
  const day = '2027-03-17';
  await openOn(page, day);
  const seqs = makePattern(puzzleFor(day).seed, false);
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.getByRole('status')).not.toBeEmpty();
  const inputs = page.locator('input[inputmode="numeric"]');
  await inputs.nth(0).fill(String((seqs[0]?.next ?? 0) + 1));
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByText('Not this one.', { exact: false })).toBeVisible();
  for (const [i, s] of seqs.entries()) await page.locator(`#pt-${i}`).fill(String(s.next));
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('heading', { name: 'Solved' })).toBeVisible();
  await expect(page.locator('[data-share]')).toHaveText(/with 1 hint$/);
  const [result] = await stored(page);
  expect(result?.p).toMatchObject({ d: day, k: 'pattern', ok: true, h: 1, m: 1 });
});

test('Path Memory: watch, slip, and trace the route', async ({ page }) => {
  const day = '2027-03-18';
  await page.clock.install({ time: new Date(`${day}T09:00:00`) });
  await page.goto('puzzle/');
  await page.clock.pauseAt(new Date(`${day}T09:00:05`));
  await page.getByRole('button', { name: 'Start the puzzle' }).click();
  const cells = makePath(puzzleFor(day).seed).cells;
  await page.clock.runFor(400 + cells.length * 650 + 50);
  await expect(page.getByText(/Now trace it/)).toBeVisible();
  const wrong = [0, 1, 2, 3].find((c) => c !== cells[0]) as number;
  await page.locator(`[data-cell="${wrong}"]`).click();
  for (const c of cells) await page.locator(`[data-cell="${c}"]`).click();
  await expect(page.getByRole('heading', { name: 'Solved' })).toBeVisible();
  const [result] = await stored(page);
  expect(result?.p).toMatchObject({ d: day, k: 'path', ok: true, m: 1 });
});

test('showing the answer counts as not solved; archive and Home show the state', async ({
  page,
}) => {
  const day = '2027-03-20';
  await openOn(page, day);
  await page.getByRole('button', { name: 'Show the answer' }).click();
  // Giving up the day is asked about first.
  await page.getByRole('dialog').getByRole('button', { name: 'Show the answer' }).click();
  await expect(page.getByRole('heading', { name: 'The answer' })).toBeVisible();
  // The solved puzzle is on the screen, not only promised.
  await expect(page.locator('.ex-result .ex-board')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the puzzle' }).click();
  await expect(page.locator('[data-earlier]')).toHaveText('Answer shown');
  const archive = page.getByRole('region', { name: 'The last 7 days' });
  await expect(archive.getByRole('link')).toHaveCount(7);
  await archive.getByRole('link', { name: /Thursday/ }).click();
  await expect(page.getByRole('heading', { name: /Path Memory/ })).toBeVisible();
  await page.goto('./');
  await expect(page.locator('[data-puzzle-card]')).toContainText(
    "Today's puzzle: Mini Sudoku 6 by 6",
  );
  await expect(page.locator('[data-puzzle-card]')).toContainText('Answer shown');
});
