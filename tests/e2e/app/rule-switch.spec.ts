// Rule Switch in the built site, played by reading the card the way a person would, on a paused
// fake clock, with stored results.

import { expect, test, type Page } from '@playwright/test';
import { callSource, serveSource } from '../helpers/source.ts';

test.describe.configure({ timeout: 180_000 });

const START = new Date('2027-01-04T09:00:00');
// Where the clock is paused: far enough ahead that a slow page load never gets there first.
const PAUSED = new Date(START.getTime() + 60_000);

interface Stored {
  r: {
    c: { w: string; l: number; n: number; cu?: number };
    m: { ms: number; sm: number; acc: number };
    im: string;
    ok: boolean;
  };
}

test.beforeEach(async ({ page }) => {
  await serveSource(page);
  await page.clock.install({ time: START });
});

const results = async (page: Page) =>
  (await callSource<Stored[]>(page, 'data/results.ts', 'listResults', 'rule-switch')).map(
    (x) => x.r,
  );

/** Rounds played earlier, so a level is reached without playing them here. */
async function played(page: Page, w: 'num' | 'color' | 'both', levels: number[]) {
  for (const l of levels)
    await callSource(page, 'data/results.ts', 'recordResult', {
      g: 'rule-switch',
      c: { w, l, n: 32, s: 'earlier' },
      m: { ms: 1500, sm: 1200, acc: 1 },
      im: 'keyboard',
      pace: 'standard',
      ok: true,
    });
}

const INKS: Record<string, string> = {
  'rgb(255, 66, 66)': 'red',
  'rgb(61, 162, 245)': 'blue',
  'rgb(112, 225, 168)': 'green',
  'rgb(255, 242, 56)': 'yellow',
  'rgb(196, 22, 28)': 'red',
  'rgb(0, 103, 163)': 'blue',
  'rgb(0, 122, 90)': 'green',
  'rgb(26, 26, 26)': 'black',
};

/** The card as it is shown, and the button that is right for it. */
async function readCard(page: Page) {
  const card = await page.locator('.rule-card').evaluate((el) => {
    const word = el.querySelector<HTMLElement>('.word');
    return {
      question: el.querySelector('.question')?.textContent?.trim() ?? '',
      number: Number(el.querySelector('.number')?.textContent),
      word: word?.textContent?.trim().toLowerCase(),
      ink: word ? getComputedStyle(word).color : '',
      opposite: el.classList.contains('turned'),
    };
  });
  const ink = INKS[card.ink];
  const limit = Number(card.question.match(/than (\d+)/)?.[1]);
  const asked = card.question.match(/Is the (ink|word) (\w+)\?/);
  const truth = card.question.startsWith('Bigger')
    ? card.number > limit
    : card.question.startsWith('Smaller')
      ? card.number < limit
      : card.question === 'Even?'
        ? card.number % 2 === 0
        : card.question === 'Odd?'
          ? card.number % 2 === 1
          : asked
            ? (asked[1] === 'ink' ? ink : card.word) === asked[2]
            : card.word === ink;
  const rule = asked?.[1] ?? card.question.split(' ')[0];
  return { ...card, rule, yes: truth !== card.opposite };
}

async function begin(page: Page, name: RegExp | string = 'Start') {
  await page.clock.pauseAt(PAUSED);
  await page.getByRole('button', { name }).click();
  await page.clock.runFor(3000);
}

test('numbers at level 1: No and Yes by key and by tap, with the time after a change', async ({
  page,
}) => {
  await page.goto('games/rule-switch/');
  await expect(page.getByText('Level 1 · Bigger, smaller')).toBeVisible();
  await begin(page);
  let rule: string | undefined;
  let changes = 0;
  for (let i = 0; i < 32; i++) {
    await expect(page.getByText(`${i + 1} of 32`, { exact: true })).toBeVisible();
    const card = await readCard(page);
    expect(['Bigger', 'Smaller']).toContain(card.rule);
    expect(card.opposite).toBe(false);
    const change = rule !== undefined && card.rule !== rule;
    if (change) changes += 1;
    rule = card.rule;
    await page.clock.runFor(change ? 900 : 700);
    const yes = i === 3 ? !card.yes : card.yes;
    if (i % 4 === 0) await page.getByRole('button', { name: yes ? 'Yes' : 'No' }).click();
    else await page.keyboard.press(i % 2 ? (yes ? 'ArrowRight' : 'ArrowLeft') : yes ? 'y' : 'n');
    await expect(page.locator(`[data-mark=${i === 3 ? 'wrong' : 'right'}]`)).toBeVisible();
    // A second press while the mark shows is ignored.
    await page.keyboard.press('ArrowRight');
    await page.clock.runFor(350);
  }
  expect(changes).toBe(16);
  await expect(page.getByRole('heading', { name: '900 ms' })).toBeVisible();
  await expect(page.getByText('97% right · 700 ms when the rule stayed the same')).toBeVisible();
  const [stored] = await results(page);
  expect(stored).toMatchObject({
    c: { w: 'num', l: 1, n: 32 },
    m: { ms: 900, sm: 700, acc: 0.969 },
    im: 'keyboard',
    ok: true,
  });
});

for (const theme of ['dark', 'light'] as const)
  test(`numbers and colors at level 3 in the ${theme} theme: some cards are opposite`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('games/rule-switch/');
    await played(page, 'both', [1, 1, 2, 2]);
    await page.reload();
    await expect(page.getByText('Level 3 · Some opposite')).toBeVisible();
    await expect(page.getByText('1,500 ms')).toHaveCount(0);
    await begin(page);
    const seen = { opposite: 0, words: 0, colors: new Set<string>() };
    for (let i = 0; i < 32; i++) {
      await expect(page.getByText(`${i + 1} of 32`, { exact: true })).toBeVisible();
      const card = await readCard(page);
      if (card.opposite) {
        seen.opposite += 1;
        await expect(page.getByText('Opposite', { exact: true })).toBeVisible();
      }
      if (card.word) {
        seen.words += 1;
        seen.colors.add(card.word).add(INKS[card.ink] ?? card.ink);
      }
      await page.clock.runFor(800);
      await page.keyboard.press(card.yes ? 'ArrowRight' : 'ArrowLeft');
      await page.clock.runFor(350);
    }
    expect(seen.opposite).toBe(10);
    expect(seen.words).toBe(16);
    // Black ink cannot be seen on a dark card, so yellow takes its place there.
    expect(seen.colors.has('black')).toBe(theme === 'light');
    expect(seen.colors.has('yellow')).toBe(theme === 'dark');
    await expect(page.getByRole('heading', { name: '800 ms' })).toBeVisible();
    await expect(page.getByText(/^100% right/)).toBeVisible();
    expect((await results(page)).at(-1)).toMatchObject({ c: { w: 'both', l: 3 }, ok: true });
  });

test('guessing does not count, and a pause brings the same question back', async ({ page }) => {
  await page.goto('games/rule-switch/');
  await begin(page);
  const before = await readCard(page);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await expect(page.locator('.rule-card')).toHaveCount(0);
  await page.keyboard.press('y');
  await page.getByRole('button', { name: 'Resume' }).first().click();
  expect(await readCard(page)).toEqual(before);
  await expect(page.getByText('1 of 32', { exact: true })).toBeVisible();
  for (let i = 0; i < 32; i++) {
    await page.clock.runFor(600);
    await page.keyboard.press('y');
    await page.clock.runFor(350);
  }
  await expect(page.getByRole('heading', { name: 'This run does not count' })).toBeVisible();
  expect(await results(page)).toMatchObject([{ m: { acc: 0.5 }, ok: false }]);
});

test('set by hand: Match alone, every question opposite, practice only', async ({ page }) => {
  await page.goto('games/rule-switch/');
  await callSource(page, 'data/settings.ts', 'saveSetting', 'advanced', 'on');
  await played(page, 'color', [1, 1]);
  await page.reload();
  await expect(page.getByText('Level 2 · Match too')).toBeVisible();
  await page.getByRole('button', { name: /Customize/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Customize' });
  await expect(sheet.getByText('Number questions')).toHaveCount(0);
  await sheet.getByText('Ink or word', { exact: true }).click();
  // The last kind of question stays ticked.
  await sheet.getByText('Match', { exact: true }).click();
  await sheet.getByText('All', { exact: true }).click();
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('Practice round: match, all opposite.')).toBeVisible();
  await begin(page, 'Start practice round');
  for (let i = 0; i < 32; i++) {
    const card = await readCard(page);
    expect(card).toMatchObject({ question: 'Does the word match its ink?', opposite: true });
    await page.clock.runFor(700);
    await page.keyboard.press(card.yes ? 'y' : 'n');
    await page.clock.runFor(350);
  }
  await expect(page.getByText('Practice only: your bests and level are unchanged.')).toBeVisible();
  await expect(page.getByText('Your typical answer time', { exact: true })).toBeVisible();
  expect((await results(page)).at(-1)).toMatchObject({ c: { cu: 1 }, m: { acc: 1 }, ok: false });
});

test('Start shows without scrolling on a phone, at every level', async ({ page }) => {
  await page.goto('games/rule-switch/');
  await played(page, 'both', [1, 1, 2, 2, 3, 3]);
  for (const [width, height] of [
    [390, 844],
    [360, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.reload();
    for (const w of ['Numbers', 'Colors', 'Both']) {
      await page.getByText(w, { exact: true }).click();
      const start = (await page.getByRole('button', { name: 'Start' }).boundingBox())!;
      const tabs = (await page.locator('.bottom-tabs').boundingBox())!;
      expect(start.y + start.height, `${w} at ${width}`).toBeLessThanOrEqual(tabs.y);
    }
  }
});

test('in the quick daily plan: a short round, then on, and colors the next time', async ({
  page,
}) => {
  // On this date the second slot goes to Rule Switch (the pick is seeded by the date).
  const day = '2027-01-24';
  await page.clock.setFixedTime(new Date(`${day}T09:00:00`));
  await page.goto('play/?mode=quick');
  await page.evaluate(
    (d) =>
      localStorage.setItem(
        'mimynd:plan:quick',
        JSON.stringify({ day: d, mode: 'quick', step: 1, skipped: [] }),
      ),
    day,
  );
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Rule Switch' })).toBeVisible();
  await expect(page.getByText('Level 1 · Bigger, smaller')).toBeVisible();
  // The plan chooses what to play with.
  await expect(page.getByText('With', { exact: true })).toHaveCount(0);
  await page.clock.pauseAt(new Date(`${day}T09:01:00`));
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.runFor(3000);
  for (let i = 0; i < 16; i++) {
    await expect(page.getByText(`${i + 1} of 16`, { exact: true })).toBeVisible();
    const card = await readCard(page);
    await page.clock.runFor(800);
    await page.keyboard.press(card.yes ? 'y' : 'n');
    await page.clock.runFor(350);
  }
  await expect(page.getByRole('heading', { name: '800 ms' })).toBeVisible();
  await page.clock.runFor(1000);
  await page.reload();
  await page.evaluate(
    (d) =>
      localStorage.setItem(
        'mimynd:plan:quick',
        JSON.stringify({ day: d, mode: 'quick', step: 1, skipped: [] }),
      ),
    day,
  );
  await page.reload();
  await expect(page.getByText('Level 1 · Ink or word')).toBeVisible();
});
