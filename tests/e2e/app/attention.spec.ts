// The attention games in the built site: Go / No-Go, Trail Making and Visual Search, played the
// way a person would on a paused fake clock, with stored results.

import { expect, test, type Page } from '@playwright/test';
import { callSource, serveSource } from '../helpers/source.ts';

test.describe.configure({ timeout: 180_000 });

const START = new Date('2027-01-04T09:00:00');
// Where the clock is paused: far enough ahead that a slow page load never gets there first.
const PAUSED = new Date(START.getTime() + 60_000);

test.beforeEach(async ({ page }) => {
  await serveSource(page);
  await page.clock.install({ time: START });
});

async function results<T>(page: Page, game: string) {
  return (await callSource<{ r: T }[]>(page, 'data/results.ts', 'listResults', game)).map(
    (x) => x.r,
  );
}

test('Go / No-Go: press for round shapes, hold back for the stop shape', async ({ page }) => {
  await page.goto('games/go-no-go/');
  await page.clock.pauseAt(PAUSED);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.runFor(3000);
  const pad = page.getByRole('button', { name: 'Press here' });
  await expect(pad).toBeVisible();
  const seen = new Set<string>();
  let falseAlarm = false;
  while (!(await page.getByRole('heading', { name: /\d+ ms/ }).count())) {
    // Jumps, not ticks: drawing every frame of a whole round takes longer than playing it.
    await page.clock.fastForward(100);
    const showing = (await pad.count()) ? await pad.getAttribute('data-showing') : '';
    const step = (await page.getByText(/^\d+ of \d+$/).count())
      ? await page.getByText(/^\d+ of \d+$/).textContent()
      : '';
    if (!showing || seen.has(`${step}`)) continue;
    seen.add(`${step}`);
    if (showing === 'go') {
      await page.clock.fastForward(300);
      await page.keyboard.press('Space');
    } else if (!falseAlarm) {
      falseAlarm = true;
      await page.clock.fastForward(300);
      await pad.click();
    }
  }
  await expect(page.getByText(/Pressed on the stop shape: 1/)).toBeVisible();
  const [stored] = await results<{
    c: { n: number };
    m: { h: number; mi: number; fa: number; rt: number; acc: number };
    ok: boolean;
  }>(page, 'go-no-go');
  expect(stored?.c.n).toBe(40);
  expect(stored?.m).toMatchObject({ h: 30, mi: 0, fa: 1 });
  expect(stored?.m.rt).toBeGreaterThanOrEqual(300);
  expect(stored?.m.rt).toBeLessThan(500);
  expect(stored?.m.acc).toBeCloseTo(39 / 40, 3);
  expect(stored?.ok).toBe(true);
});

test('Trail Making: part A in order, a wrong tap, part B switching shapes', async ({ page }) => {
  await page.goto('games/trail-making/');
  await page.clock.pauseAt(PAUSED);
  await expect(page.getByText(/Switch each time: 1 circle, 1 square/)).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.runFor(3000);
  await expect(page.locator('[data-node]')).toHaveCount(15);
  await page.locator('[data-node="a3"]').click();
  await expect(page.locator('[data-node="a3"]')).toHaveClass(/wrong/);
  for (let i = 1; i <= 15; i++) {
    await page.clock.runFor(200);
    await page.locator(`[data-node="a${i}"]`).click();
  }
  await expect(page.getByRole('heading', { name: 'Now part B' })).toBeVisible();
  await page.getByRole('button', { name: 'Start part B' }).click();
  await page.clock.runFor(3000);
  await expect(page.locator('[data-node]')).toHaveCount(16);
  for (let n = 1; n <= 8; n++) {
    for (const shape of ['c', 's']) {
      await page.clock.runFor(300);
      const node = page.locator(`[data-node="${shape}${n}"]`);
      if (n === 1 && shape === 'c') {
        await node.focus();
        await page.keyboard.press('Enter');
      } else await node.click();
    }
  }
  await expect(page.getByRole('heading', { name: 'Your times' })).toBeVisible();
  await expect(page.getByText('1 wrong tap')).toBeVisible();
  const [stored] = await results<{
    c: { p: string };
    m: { a: number; b: number; ea: number; eb: number };
  }>(page, 'trail-making');
  expect(stored?.c.p).toBe('AB');
  expect(stored?.m).toMatchObject({ a: 3000, b: 4800, ea: 1, eb: 0 });
});

test('Visual Search: find the ring with the gap at the top on every board', async ({ page }) => {
  await page.goto('games/visual-search/');
  await page.clock.pauseAt(PAUSED);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.runFor(3000);
  for (let i = 0; i < 12; i++) {
    await expect(page.getByText(`${i + 1} of 12`, { exact: true })).toBeVisible();
    const rings = page.getByRole('group', { name: 'Rings' }).getByRole('button');
    expect([6, 12]).toContain(await rings.count());
    await expect(page.getByRole('button', { name: 'Ring, gap at the top' })).toHaveCount(1);
    await page.clock.runFor(500);
    if (i === 0) await page.locator('.spot:not([data-target])').first().click();
    await page.locator('[data-target]').click();
    await page.clock.runFor(400);
  }
  await expect(page.getByRole('heading', { name: '0.5 s' })).toBeVisible();
  await expect(page.getByText('92% found on the first tap')).toBeVisible();
  const [stored] = await results<{
    c: { l: number; n: number };
    m: { ms: number; ft: number; w: number };
  }>(page, 'visual-search');
  expect(stored).toMatchObject({ c: { l: 1, n: 12 }, m: { ms: 500, ft: 0.917, w: 1 } });
});

test('Practice lists the attention games, and Progress shows their bests', async ({ page }) => {
  await page.goto('practice/');
  await page.getByRole('button', { name: 'Attention', exact: true }).click();
  await expect(page.getByText(/^\d+ exercises?$/)).toBeVisible();
  for (const name of ['Go / No-Go', 'Trail Making', 'Visual Search', 'Rule Switch'])
    await expect(page.getByRole('link', { name: new RegExp(`^${name}`) })).toBeVisible();
  await callSource(page, 'data/results.ts', 'recordResult', {
    g: 'trail-making',
    c: { s: 'x', p: 'AB' },
    m: { a: 31000, b: 52000, ea: 0, eb: 1 },
    im: 'touch',
    pace: 'standard',
    ok: true,
  });
  await page.goto('progress/');
  const bests = page.getByRole('region', { name: 'Personal bests' });
  await expect(bests.getByText('Trail Making · Part A')).toBeVisible();
  await expect(bests.getByText('0:31')).toBeVisible();
  await expect(bests.getByText('Trail Making · Part B')).toBeVisible();
});
