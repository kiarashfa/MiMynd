// Speed Math in the built site: full runs by keyboard and by keypad, pausing, stored results and
// personal bests. Source modules are served as plain JavaScript to read the stored results.

import { expect, test, type Page } from '@playwright/test';
import { serveSource } from '../helpers/source.ts';

// Full runs include a 3 second countdown and a short wait per problem.
test.describe.configure({ timeout: 120_000 });

async function currentAnswer(page: Page): Promise<number> {
  const el = page.locator('[data-current]');
  const [a, b, op] = await Promise.all([
    el.getAttribute('data-a'),
    el.getAttribute('data-b'),
    el.getAttribute('data-op'),
  ]);
  const x = Number(a);
  const y = Number(b);
  return op === '+' ? x + y : op === '-' ? x - y : op === 'x' ? x * y : x / y;
}

/** A wrong answer with the same number of digits. */
const wrongFor = (answer: number) =>
  answer < 9 ? answer + 1 : answer === 9 ? 8 : answer === 10 ? 11 : answer - 1;

async function startSheet(page: Page, length: '10' | '20' | '50', format = 'Worksheet') {
  await page.getByText(format, { exact: true }).click();
  await page.getByText(length, { exact: true }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('[data-current]')).toBeVisible({ timeout: 6000 });
}

async function play(
  page: Page,
  count: number,
  opts: { by: 'keyboard' | 'keypad'; perProblemMs: number; wrongFirst?: boolean },
  ends: RegExp | string = /Result/,
) {
  for (let i = 0; i < count; i++) {
    await expect(page.getByText(`${i + 1} of ${count}`, { exact: true })).toBeVisible();
    const answer = await currentAnswer(page);
    if (i === 0 && opts.wrongFirst) {
      await page.keyboard.type(String(wrongFor(answer)));
      await page.waitForTimeout(450);
    }
    await page.waitForTimeout(opts.perProblemMs);
    if (opts.by === 'keyboard') {
      await page.keyboard.type(String(answer));
    } else {
      for (const digit of String(answer)) {
        await page
          .getByRole('group', { name: 'Keypad' })
          .getByRole('button', { name: digit, exact: true })
          .click();
      }
    }
  }
  await expect(page.getByRole('heading', { level: 2, name: ends })).toBeVisible();
}

async function storedResults(page: Page) {
  return page.evaluate(async () => {
    const mod = await import(new URL('__src__/data/results.ts', document.baseURI).href);
    return (await mod.listResults('speed-math')) as {
      r: {
        c: { n: number; l: number; f: string };
        m: { ft: number; w: number; pz: number };
        im: string;
        ok: boolean;
      };
    }[];
  });
}

test.beforeEach(async ({ page }) => {
  await serveSource(page);
  await page.goto('games/speed-math/');
});

test('a keyboard run records the result, and a faster second run is a personal best', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'a phone starts from the best with its keypad');
  await startSheet(page, '10');
  await play(page, 10, { by: 'keyboard', perProblemMs: 600, wrongFirst: true });
  await expect(page.getByText('90% right first time')).toBeVisible();
  await expect(page.getByText('Your first run on this sheet.')).toBeVisible();
  await expect(page.getByText('New personal best')).toHaveCount(0);

  let results = await storedResults(page);
  expect(results).toHaveLength(1);
  expect(results[0]?.r).toMatchObject({
    c: { n: 10, l: 1, f: 'sheet' },
    m: { ft: 0.9, w: 1, pz: 0 },
    im: 'keyboard',
    ok: true,
  });

  await page.getByRole('button', { name: 'Go again' }).click();
  await expect(page.locator('[data-current]')).toBeVisible({ timeout: 6000 });
  await play(page, 10, { by: 'keyboard', perProblemMs: 350 });
  await expect(page.getByText('New personal best')).toBeVisible();
  await expect(page.getByText('100% right first time')).toBeVisible();
  results = await storedResults(page);
  expect(results).toHaveLength(2);

  // The intro now shows the best time for this sheet.
  await page.getByRole('button', { name: 'Change the sheet' }).click();
  await expect(page.getByText('Your best')).toBeVisible();
  await expect(page.getByText('Not yet')).toHaveCount(0);
});

test('a keypad run on flashcards is stored as touch input', async ({ page }) => {
  await startSheet(page, '10', 'Flashcards');
  await expect(page.locator('ol li')).toHaveCount(0);
  await play(page, 10, { by: 'keypad', perProblemMs: 300 });
  const results = await storedResults(page);
  expect(results[0]?.r).toMatchObject({ c: { f: 'cards' }, im: 'touch', ok: true });
});

test('pausing hides the problems and stops the clock', async ({ page }) => {
  await startSheet(page, '10');
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await expect(page.locator('[data-current]')).toHaveCount(0);
  const clock = await page.locator('[aria-hidden="true"].tabular-nums').first().textContent();
  await page.waitForTimeout(1200);
  expect(await page.locator('[aria-hidden="true"].tabular-nums').first().textContent()).toBe(clock);
  await page.getByRole('button', { name: 'Resume' }).first().click();
  await expect(page.locator('[data-current]')).toBeVisible();
  await play(page, 10, { by: 'keyboard', perProblemMs: 350 });
  const results = await storedResults(page);
  expect(results[0]?.r.m.pz).toBe(1);
});

test('answering faster than humanly possible does not count', async ({ page }) => {
  // On a paused clock the speed is exact, however slow the computer is: 0.2 s for each problem.
  await page.clock.install({ time: new Date('2027-01-04T09:00:00') });
  await page.reload();
  await page.clock.pauseAt(new Date('2027-01-04T10:00:00'));
  await page.getByText('10', { exact: true }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.runFor(3100);
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`${i + 1} of 10`, { exact: true })).toBeVisible();
    await page.clock.runFor(200);
    await page.keyboard.type(String(await currentAnswer(page)));
  }
  await expect(page.getByRole('heading', { name: 'This run does not count' })).toBeVisible();
  await expect(page.getByText(/too quick to be a real one/)).toBeVisible();
  const results = await storedResults(page);
  expect(results[0]?.r.ok).toBe(false);
});
