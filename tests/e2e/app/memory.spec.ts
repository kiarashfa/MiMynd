// The memory games in the built site: N-Back, Spatial Span and Word List, played the way a person
// would, with stored results, levels and personal bests. A paused fake clock keeps the timed
// games fast and exact.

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

const lit = async (page: Page) => Number(await page.locator('[data-lit]').getAttribute('data-lit'));

/** Plays a whole N-Back round, pressing Match on every target (and on `extra` other trials). */
async function playNBack(
  page: Page,
  opts: { miss?: number; extra?: number; by?: 'key' | 'click' },
) {
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.runFor(3000);
  const level = Number(
    (
      await page
        .getByText(/^\d-back$/)
        .first()
        .textContent()
    )?.[0],
  );
  const progress = page.getByText(/^\d+ of \d+$/);
  await expect(progress).toBeVisible();
  const total = Number((await progress.textContent())?.split(' of ')[1]);
  const cells: number[] = [];
  let misses = opts.miss ?? 0;
  let extra = opts.extra ?? 0;
  for (let i = 0; i < total; i++) {
    await expect(page.getByText(`${i + 1} of ${total}`, { exact: true })).toBeVisible();
    cells.push(await lit(page));
    const target = i >= level && cells[i] === cells[i - level];
    let press = false;
    if (target && misses > 0) misses--;
    else if (target) press = true;
    else if (i >= level && extra > 0) {
      extra--;
      press = true;
    }
    if (press) {
      if (opts.by === 'click') await page.getByRole('button', { name: 'Match' }).click();
      else await page.keyboard.press('Space');
      // The press is marked right or wrong.
      const marked = page.getByRole('button', { name: target ? 'Match' : 'Not a match' });
      await expect(marked.and(page.locator('[aria-pressed="true"]'))).toBeVisible();
    }
    await page.clock.runFor(3000);
  }
  await expect(page.getByRole('heading', { level: 2, name: /Right answers/ })).toBeVisible();
  return { level, total };
}

test('N-Back: a clean round moves up a level, a weak one comes back down', async ({ page }) => {
  await page.goto('games/n-back/');
  await page.clock.pauseAt(PAUSED);
  await expect(page.getByText('Example at 1-back')).toBeVisible();
  const first = await playNBack(page, { by: 'key' });
  expect(first).toEqual({ level: 1, total: 21 });
  await expect(page.getByRole('heading', { name: 'Right answers: 100%' })).toBeVisible();
  await expect(page.getByText('Well done. Next round: 2-back.')).toBeVisible();

  await page.getByRole('button', { name: 'Play again' }).click();
  await page.clock.runFor(3000);
  await expect(
    page.getByText('Just watch: 2 more squares before matches can start.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Match' })).toBeDisabled();
  // Escape asks about leaving; leaving goes back to the start, where the helper plays a full round.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Leave', exact: true }).click();

  const second = await playNBack(page, { miss: 4, extra: 3, by: 'click' });
  expect(second.level).toBe(2);
  await expect(page.getByText('Next round: 1-back, to build up again.')).toBeVisible();

  const stored = await results<{
    c: { n: number; t: number };
    m: { h: number; mi: number; fa: number; acc: number };
    im: string;
  }>(page, 'n-back');
  expect(stored).toHaveLength(2);
  expect(stored[0]).toMatchObject({
    c: { n: 1, t: 20 },
    m: { h: 6, mi: 0, fa: 0, acc: 1 },
    im: 'keyboard',
  });
  expect(stored[1]).toMatchObject({ c: { n: 2, t: 20 }, m: { h: 2, mi: 4, fa: 3 }, im: 'touch' });
});

/** Watches one Spatial Span sequence and returns the blocks in the order they lit. */
async function watch(page: Page): Promise<number[]> {
  const board = page.getByRole('group', { name: 'Blocks' });
  const seen: number[] = [];
  await page.clock.runFor(700);
  while ((await board.getAttribute('data-phase')) === 'show') {
    const on = page.locator('[data-block][data-lit]');
    if (await on.count()) seen.push(Number(await on.getAttribute('data-block')));
    await page.clock.runFor(1000);
  }
  await expect(board).toHaveAttribute('data-phase', 'answer');
  return seen;
}

async function answer(page: Page, blocks: number[], by: 'click' | 'key' = 'click') {
  for (const b of blocks) {
    const block = page.locator(`[data-block="${b}"]`);
    if (by === 'click') await block.click();
    else {
      await block.focus();
      await page.keyboard.press('Enter');
    }
  }
  await page.clock.runFor(900);
}

/** One tap that is off from the start, so the try ends at once. */
const wrong = (target: number[]) => [[0, 1, 2, 3].find((b) => b !== target[0]) as number];

test('Spatial Span: forward then backward, with a second try and a stored span', async ({
  page,
}) => {
  await page.goto('games/spatial-span/');
  await page.clock.pauseAt(PAUSED);
  await page.getByRole('button', { name: 'Start' }).click();

  // Forward: 3 and 4 right, a miss and a right answer at 5, then two misses at 6.
  let seq = await watch(page);
  expect(seq).toHaveLength(3);
  await answer(page, seq);
  seq = await watch(page);
  expect(seq).toHaveLength(4);
  await answer(page, seq);
  seq = await watch(page);
  expect(seq).toHaveLength(5);
  await answer(page, wrong(seq));
  seq = await watch(page);
  expect(seq).toHaveLength(5);
  await answer(page, seq);
  for (let i = 0; i < 2; i++) {
    seq = await watch(page);
    expect(seq).toHaveLength(6);
    await answer(page, wrong(seq));
  }

  await expect(page.getByRole('heading', { name: 'Now backward' })).toBeVisible();
  await expect(page.getByText(/Forward span: 5 blocks/)).toBeVisible();
  await page.getByRole('button', { name: 'Start backward' }).click();

  // Backward, by keyboard: 2 right in reverse, then two misses at 3.
  seq = await watch(page);
  expect(seq).toHaveLength(2);
  await answer(page, [...seq].reverse(), 'key');
  for (let i = 0; i < 2; i++) {
    seq = await watch(page);
    expect(seq).toHaveLength(3);
    await answer(page, wrong([...seq].reverse()), 'key');
  }

  await expect(page.getByRole('heading', { name: /Your span/ })).toBeVisible();
  const stored = await results<{ c: { d: string }; m: { f?: number; b?: number } }>(
    page,
    'spatial-span',
  );
  expect(stored).toEqual([
    expect.objectContaining({ c: expect.objectContaining({ d: 'fb' }), m: { f: 5, b: 2 } }),
  ]);

  // The next run starts one below the last span.
  await page.getByRole('button', { name: 'Play again' }).click();
  seq = await watch(page);
  expect(seq).toHaveLength(4);
});

test('Word List: study, write with a typo, and a suggestion that grows', async ({ page }) => {
  await page.goto('games/word-list/');
  await expect(page.getByText('Suggested for you: 10 words.')).toBeVisible();

  for (const [round, keep] of [
    [1, 9],
    [2, 8],
  ] as const) {
    await page.getByRole('button', { name: 'Show 10 words' }).click();
    const list = await page.locator('[data-words] li').allTextContents();
    expect(list).toHaveLength(10);
    await page.getByRole('button', { name: 'I am ready to write' }).click();
    // Most of the study time is left, so it asks first.
    await page.getByRole('button', { name: 'Start writing' }).click();
    const input = page.getByLabel('A word you remember');
    for (const [i, word] of list.slice(0, keep).entries()) {
      // One small typo per list: a dropped last letter on a long word still counts.
      await input.fill(i === 0 && word.length >= 5 ? word.slice(0, -1) : word);
      await input.press('Enter');
    }
    await input.fill('zzzz');
    await input.press('Enter');
    await page.getByRole('button', { name: 'Finish list' }).click();
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: `Words remembered: ${keep} of 10` }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'The ones that got away' })).toBeVisible();
    if (round === 1) await page.getByRole('button', { name: 'Back to the start' }).click();
  }
  await expect(page.getByText('Strong work. Next time, try 20 words.')).toBeVisible();

  const stored = await results<{ c: { n: number }; m: { f: number; x: number } }>(
    page,
    'word-list',
  );
  expect(stored.map((r) => [r.c.n, r.m.f, r.m.x])).toEqual([
    [10, 9, 1],
    [10, 8, 1],
  ]);

  await page.getByRole('button', { name: 'Back to the start' }).click();
  await expect(page.getByText('Suggested for you: 20 words.')).toBeVisible();
  await expect(page.getByRole('radio', { name: /^20\b/ })).toBeChecked();
});

test('the memory games feed working memory and recall on Progress', async ({ page }) => {
  await page.goto('progress/');
  for (let i = 0; i < 3; i++) {
    await callSource(page, 'data/results.ts', 'recordResult', {
      g: 'n-back',
      c: { n: 2, t: 20, s: `s${i}` },
      m: { h: 6, mi: 0, fa: 1, acc: 0.95, d: 3 },
      im: 'keyboard',
      pace: 'standard',
      ok: true,
    });
    await callSource(page, 'data/results.ts', 'recordResult', {
      g: 'word-list',
      c: { n: 20, s: `w${i}` },
      m: { f: 14 + i, x: 0 },
      pace: 'standard',
      ok: true,
    });
  }
  await callSource(page, 'data/results.ts', 'recordResult', {
    g: 'spatial-span',
    c: { s: 'x', d: 'fb' },
    m: { f: 6, b: 4 },
    im: 'touch',
    pace: 'standard',
    ok: true,
  });
  await page.reload();
  const profile = page.getByRole('region', { name: 'Brain Profile' });
  await expect(profile.getByText('Working memory')).toBeVisible();
  const bests = page.getByRole('region', { name: 'Personal bests' });
  await expect(bests.getByText('N-Back')).toBeVisible();
  await expect(bests.getByText('2-back · 95%')).toBeVisible();
  await expect(bests.getByText('Spatial Span · Forward')).toBeVisible();
  await expect(bests.getByText('6 blocks')).toBeVisible();
  await expect(bests.getByText('Spatial Span · Backward')).toBeVisible();
  await expect(bests.getByText('Word List · 20 words')).toBeVisible();
  await expect(bests.getByText('16 of 20')).toBeVisible();
});

test('Practice lists the memory games', async ({ page }) => {
  await page.goto('practice/');
  await page.getByRole('button', { name: 'Memory', exact: true }).click();
  await expect(page.getByText(/^\d+ exercises?$/)).toBeVisible();
  for (const [name, path] of [
    ['N-Back', 'games/n-back/'],
    ['Spatial Span', 'games/spatial-span/'],
    ['Word List', 'games/word-list/'],
    ['Name and Face', 'games/name-face/'],
    ['Picture Recall', 'games/picture-recall/'],
  ])
    await expect(page.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveAttribute(
      'href',
      new RegExp(`${path}$`),
    );
});

test('Name and Face: meet four people, name them by click, typing and key', async ({ page }) => {
  await page.goto('games/name-face/');
  await page.clock.pauseAt(PAUSED);
  await expect(page.getByText('Suggested for you: 4 faces.')).toBeVisible();
  await page.getByRole('button', { name: 'Meet 4 people' }).click();

  // Study: each face shows with its name; the next one comes by itself after a while.
  const met = new Map<string, string>();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Meet · ${i + 1} of 4`)).toBeVisible();
    const face = page.locator('svg[data-face]');
    await expect(face).toHaveAttribute('aria-label', /^A face: /);
    met.set(
      (await face.getAttribute('data-face')) as string,
      (await page.locator('[data-name]').textContent())?.trim() as string,
    );
    if (i === 0) await page.clock.runFor(6000);
    else if (i < 3) await page.getByRole('button', { name: 'Next face' }).click();
  }
  expect(new Set(met.values()).size).toBe(4);
  await page.getByRole('button', { name: 'I have met everyone' }).click();
  await page.getByRole('button', { name: 'Start naming' }).click();

  const current = async () =>
    met.get((await page.locator('svg[data-face]').getAttribute('data-face')) as string) as string;
  const choices = page.getByRole('group', { name: 'Names' });

  // 1: the right name by click.
  let name = await current();
  await choices.getByRole('button', { name }).click();
  await expect(page.locator('[data-feedback]')).toHaveText(`Right, this is ${name}.`);
  await page.getByRole('button', { name: 'Next face' }).click();

  // 2: typed, in lower case.
  name = await current();
  await page.getByRole('button', { name: 'Type the name instead' }).click();
  await page.getByLabel('Type the name').fill(name.toLowerCase());
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-feedback]')).toHaveText(`Right, this is ${name}.`);
  await page.getByRole('button', { name: 'Next face' }).click();

  // 3: a wrong name.
  name = await current();
  const names = (await choices.getByRole('button').allTextContents()).map((n) =>
    n.replace(/^\d\.\s*/, '').trim(),
  );
  const wrong = names.find((n) => n !== name && n !== 'Type the name instead') as string;
  await choices.getByRole('button', { name: wrong }).click();
  await expect(page.locator('[data-feedback]')).toHaveText(`This is ${name}.`);
  await page.getByRole('button', { name: 'Next face' }).click();

  // 4: by number key.
  name = await current();
  const order = (await choices.getByRole('button').allTextContents()).map((n) =>
    n.replace(/^\d\.\s*/, '').trim(),
  );
  await page.keyboard.press(String(order.indexOf(name) + 1));
  await expect(page.locator('[data-feedback]')).toHaveText(`Right, this is ${name}.`);
  await page.getByRole('button', { name: 'See how you did' }).click();

  await expect(page.getByRole('heading', { name: 'Names right: 3 of 4' })).toBeVisible();
  await expect(page.getByText('1 of them typed from memory')).toBeVisible();
  const stored = await results<{ c: { n: number; m: string }; m: { f: number; ty: number } }>(
    page,
    'name-face',
  );
  expect(stored).toEqual([
    expect.objectContaining({
      c: expect.objectContaining({ n: 4, m: 'learn' }),
      m: { f: 3, ty: 1 },
    }),
  ]);
});
