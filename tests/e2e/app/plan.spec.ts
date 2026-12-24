// Read Aloud, the self-check and the daily plan in the built site.

import { expect, test, type Page } from '@playwright/test';
import { callSource, serveSource } from '../helpers/source.ts';

test.describe.configure({ timeout: 180_000 });

test.beforeEach(async ({ page }) => {
  await serveSource(page);
});

async function playSpeedMath(page: Page, count: number) {
  await page.getByRole('button', { name: 'Start' }).click();
  for (let i = 0; i < count; i++) {
    const el = page.locator('[data-current]');
    await expect(page.getByText(`${i + 1} of ${count}`, { exact: true })).toBeVisible({
      timeout: 6000,
    });
    const [a, b, op] = await Promise.all(
      ['data-a', 'data-b', 'data-op'].map((k) => el.getAttribute(k)),
    );
    const x = Number(a);
    const y = Number(b);
    const answer = op === '+' ? x + y : op === '-' ? x - y : op === 'x' ? x * y : x / y;
    await page.waitForTimeout(320);
    await page.keyboard.type(String(answer));
  }
}

test('Read Aloud with your own text gives words per minute and is stored', async ({ page }) => {
  await page.goto('games/read-aloud/');
  await page.getByText('Your own text', { exact: true }).click();
  await page
    .getByLabel('Paste or type a text to read')
    .fill('One two three four five six seven eight nine ten eleven twelve.');
  await page.getByRole('button', { name: 'Show the passage' }).click();
  await expect(page.getByRole('heading', { name: 'Your text' })).toBeVisible();
  await page.waitForTimeout(3000);
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('words per minute')).toBeVisible();
  await expect(page.getByText(/Your first reading at this length/)).toBeVisible();
  const results = await callSource<{ r: { c: { p: string; w: number }; ok: boolean } }[]>(
    page,
    'data/results.ts',
    'listResults',
    'read-aloud',
  );
  expect(results[0]?.r).toMatchObject({ c: { p: 'own', w: 12 }, ok: true });
});

test('the self-check runs its three parts, forgives a typo and stores the result', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('games/self-check/');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByRole('button', { name: 'Skip this part' }).click();
  await page.getByRole('button', { name: 'Go' }).click();
  await expect(page.getByRole('list', { name: 'Color words' })).toBeVisible();
  // Each list takes a believable time to read, or it would not be kept.
  await page.clock.runFor(8000);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Go' }).click();
  await page.clock.runFor(8000);
  await page.getByRole('button', { name: 'Done' }).click();

  const list = await page.locator('ul.card li').allTextContents();
  expect(list).toHaveLength(30);
  await page.getByRole('button', { name: 'I am ready to write' }).click();
  await page.getByRole('button', { name: 'Start writing' }).click();
  const input = page.getByLabel('A word you remember');
  const long = list.find((w) => w.length >= 5) as string;
  for (const word of [
    list.find((w) => w !== long) as string,
    long.slice(0, -1).toUpperCase(),
    'notaword',
  ]) {
    await input.fill(word);
    await input.press('Enter');
  }
  await expect(page.getByText('3 words so far')).toBeVisible();
  await page.getByRole('button', { name: 'Finish list' }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByText('2 of 30')).toBeVisible();
  await expect(
    page.getByText('If you have real concerns about your memory, talk to a doctor.'),
  ).toBeVisible();

  const activity = await callSource<{
    checks: { p: { c?: number; sm?: number; sx?: number; r?: number; rl?: string[] } }[];
  }>(page, 'data/sessions.ts', 'listActivity');
  const check = activity.checks[0]?.p;
  expect(check?.c).toBeUndefined();
  expect(check?.sm).toBeGreaterThan(0);
  expect(check?.sx).toBeGreaterThan(0);
  expect(check?.r).toBe(2);
  expect(check?.rl).toHaveLength(30);
});

test('quick mode runs the plan, resumes after a reload, and marks the day on Home', async ({
  page,
}) => {
  // On this date the second slot goes to Word List (the pick is seeded by the date).
  await page.clock.install({ time: new Date('2027-01-02T09:00:00') });
  await page.goto('./');
  await expect(page.getByText('0 practice days')).toBeVisible();
  await expect(page.getByText('For memory. The games take turns.')).toBeVisible();
  await page.getByRole('link', { name: 'Quick mode, about 2 minutes' }).click();
  await expect(page).toHaveURL(/play\/\?mode=quick/);
  await playSpeedMath(page, 10);
  await page.getByRole('button', { name: 'Continue' }).click();

  // Leaving and coming back continues with the second step: a short word list.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Show 10 words' })).toBeVisible();
  await page.getByRole('button', { name: 'Show 10 words' }).click();
  const words = await page.locator('[data-words] li').allTextContents();
  await page.getByRole('button', { name: 'I am ready to write' }).click();
  await page.getByRole('button', { name: 'Start writing' }).click();
  // One word of the list, so the round counts.
  await page.getByLabel('A word you remember').fill(words[0] as string);
  await page.getByRole('button', { name: 'Add word' }).click();
  await page.getByRole('button', { name: 'Finish list' }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  // The day is recorded as soon as the last result shows, so leaving now loses nothing.
  const finish = page.getByRole('button', { name: "Finish today's plan" });
  await expect(finish).toBeVisible();
  await expect
    .poll(
      async () =>
        (await callSource<{ sessions: unknown[] }>(page, 'data/sessions.ts', 'listActivity'))
          .sessions.length,
    )
    .toBe(1);
  await finish.click();
  await expect(page.getByRole('heading', { name: 'Done for today.' })).toBeVisible();

  await page.getByRole('link', { name: 'Back to Today' }).click();
  await expect(page.getByText('Done for today. See you tomorrow.')).toBeVisible();
  await expect(page.getByText('1 practice day')).toBeVisible();
  const activity = await callSource<{ sessions: { p: { m: string; g: string[] } }[] }>(
    page,
    'data/sessions.ts',
    'listActivity',
  );
  expect(activity.sessions.map((s) => s.p)).toEqual([
    { m: 'quick', g: ['speed-math', 'word-list'] },
  ]);
});

test('Home offers a self-check after five sessions, and Not now hides it for the day', async ({
  page,
}) => {
  await page.goto('./');
  for (let i = 0; i < 5; i++)
    await callSource(page, 'data/sessions.ts', 'recordSession', {
      m: 'standard',
      g: ['speed-math', 'read-aloud'],
    });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Time for a self-check' })).toBeVisible();
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByRole('heading', { name: 'Time for a self-check' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Done for today. See you tomorrow.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Time for a self-check' })).toHaveCount(0);
});

test('a double tap on Continue does not skip the next exercise, and Home keeps the day straight', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2027-01-02T09:00:00') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('play/?mode=quick');
  await playSpeedMath(page, 10);
  const next = page.getByRole('button', { name: 'Continue' });
  await page.waitForTimeout(700);
  await next.dblclick();
  await expect(page.getByRole('button', { name: 'Show 10 words' })).toBeVisible();
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Skip this exercise' }).click();
  await expect(page.getByRole('heading', { name: 'Done for today.' })).toBeVisible();
  // Home lists what was played, and nothing else as done.
  await page.goto('./');
  await expect(page.getByRole('img', { name: '1 of 1 done' })).toBeVisible();
});

test('a plan where everything is skipped counts nothing', async ({ page }) => {
  await page.goto('play/?mode=quick');
  for (let i = 0; i < 2; i++) {
    await page.waitForTimeout(700);
    await page.getByRole('button', { name: 'Skip this exercise' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Plan set aside' })).toBeVisible();
});
