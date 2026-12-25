// The Persian pages: their own address and direction, links that stay in the language, Persian
// digits on screen and from the keyboard, and results that remember the language.

import fs from 'node:fs';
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
    .locator('header a:not([data-language]), main a, footer a, .bottom-tabs a')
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

test('Persian pages give a Persian passage and store the reading as Persian', async ({ page }) => {
  await serveSource(page);
  await page.clock.install();
  await page.goto('fa/games/read-aloud/');
  await page.getByRole('button', { name: 'نمایش متن' }).click();
  await expect(page.locator('.passage .body')).toHaveText(/^[^A-Za-z]{200,}$/);
  // The author stands under the title of the book, with an Iranian year or none.
  await expect(page.locator('.passage .by')).toHaveText(/^[^A-Za-z0-9]+$/);
  await page.clock.fastForward(90_000);
  await page.getByRole('button', { name: 'تمام', exact: true }).click();
  await expect.poll(async () => (await stored(page, 'read-aloud')).length).toBe(1);
  const { c } = (await stored(page, 'read-aloud'))[0]!.r;
  expect(c['lg']).toBe('fa');
  expect(c['p']).toMatch(/^fa-/);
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

const SCREENS = [
  '',
  'practice/',
  'progress/',
  ...['', 'profile', 'appearance', 'practice', 'sound', 'data', 'account'].map(
    (s) => `user/${s && `?section=${s}`}`,
  ),
  'learn/',
  'learn/how-it-works/',
  'learn/the-idea/',
  'learn/three-pillars/',
  'learn/habit-tips/',
  'learn/faq/',
  'learn/glossary/',
  'about/',
  'puzzle/',
  ...['speed-math', 'sudoku', 'pattern', 'target', 'trail-making', 'read-aloud'].map(
    (g) => `worksheets/?exercise=${g}`,
  ),
  '404/',
  ...['speed-math', 'read-aloud', 'n-back', 'spatial-span', 'word-list', 'name-face'].map(
    (g) => `games/${g}/`,
  ),
  ...['picture-recall', 'go-no-go', 'trail-making', 'visual-search', 'rule-switch'].map(
    (g) => `games/${g}/`,
  ),
  'games/self-check/',
];
/** Names and keys that stay in Latin letters. */
const LATIN =
  /Add to Home Screen|Share|Google Drive|Google Analytics|Dropbox|TMDB|image\.tmdb\.org|Xefy|eXir|Markey|PayPal|kiarashfa[\w.@/]*|github\.com\S*|THIRD_PARTY\.md|Train Your Brain: 60 Days to a Better Brain|API|Enter|Tab|Backspace|Esc|PDF|A4|Letter|JPEG|PNG|WebP|MiMynd|\b[MNY]\b/g;

/** English words, Latin digits and dots between facts that a screen still shows. */
async function leftovers(page: Page): Promise<string[]> {
  const text = await page.locator('body').evaluate((body) => {
    const copy = body.cloneNode(true) as HTMLElement;
    // The digits setting shows 123, and the way back to English is named in English.
    for (const el of copy.querySelectorAll(
      'script, style, template, [data-language], label:has([name="u-digits"])',
    ))
      el.remove();
    const labels = [...copy.querySelectorAll('[aria-label], [placeholder], [alt]')].map((el) =>
      ['aria-label', 'placeholder', 'alt'].map((a) => el.getAttribute(a) ?? '').join(' '),
    );
    return `${copy.textContent} ${labels.join(' ')}`;
  });
  return text.replace(LATIN, '').match(/[A-Za-z][A-Za-z ]+|[0-9]+| · /g) ?? [];
}

test('no English and no Latin digits are left on any Persian page', async ({ page }) => {
  test.slow();
  await serveSource(page);
  const found: Record<string, string[]> = {};
  const look = async (path: string) => {
    await page.goto(`fa/${path}`);
    await expect(page.locator('main')).toHaveText(/[\u0600-\u06ff]/);
    await page.waitForLoadState('networkidle');
    const left = await leftovers(page);
    if (left.length) found[path] = left;
    expect(await page.title(), path).toMatch(/ذهن من/);
  };
  await look('user/');
  await seedProfile(page);
  for (const path of SCREENS) await look(path);
  expect(found).toEqual({});
});

test('results, bests and the self-check read in Persian on Progress', async ({ page }) => {
  await serveSource(page);
  await page.goto('fa/');
  const base = { im: 'touch', pace: 'relaxed', ok: true };
  const results = [
    {
      g: 'speed-math',
      c: { f: 'sheet', n: 20, l: 1, s: 'a' },
      m: { ms: 41_000, ft: 1, w: 0, pz: 0 },
    },
    { g: 'read-aloud', c: { p: 'x', w: 60, len: 'short', lg: 'fa' }, m: { ms: 30_000, wpm: 120 } },
    { g: 'n-back', c: { n: 2, t: 20, s: 'a' }, m: { h: 5, mi: 1, fa: 1, acc: 0.9, d: 2 } },
    { g: 'spatial-span', c: { s: 'a', d: 'fb' }, m: { f: 5, b: 4 } },
    { g: 'word-list', c: { n: 10, s: 'a', lg: 'fa' }, m: { f: 7, x: 0 } },
    { g: 'name-face', c: { n: 4, s: 'a', m: 'learn', lg: 'fa' }, m: { f: 3, ty: 0 } },
    { g: 'picture-recall', c: { t: 'food', l: 1, s: 'a' }, m: { h: 4, fa: 0, k: 4 } },
    { g: 'go-no-go', c: { n: 40, s: 'a' }, m: { h: 30, mi: 0, fa: 1, rt: 420, acc: 0.95 } },
    { g: 'trail-making', c: { s: 'a', p: 'AB' }, m: { a: 9000, b: 15_000, ea: 0, eb: 1 } },
    { g: 'visual-search', c: { l: 1, n: 12, s: 'a' }, m: { ms: 1500, ft: 1, w: 0 } },
    { g: 'rule-switch', c: { w: 'num', l: 1, n: 32, s: 'a' }, m: { ms: 900, sm: 700, acc: 0.95 } },
  ];
  for (const r of results)
    await callSource(page, 'data/results.ts', 'recordResult', { ...base, ...r });
  await callSource(page, 'data/sessions.ts', 'recordSelfCheck', {
    c: 60_000,
    sx: 30_000,
    r: 12,
    lg: 'fa',
  });
  await page.goto('fa/progress/');
  await expect(page.locator('#pr-bests')).toBeVisible();
  expect(await leftovers(page)).toEqual([]);
  await page.goto('fa/practice/');
  await expect(page.locator('[data-status="speed-math"]')).toHaveText(/۰:۴۱/);
  expect(await leftovers(page)).toEqual([]);
});

test('a missing address under /fa/ shows the Persian page', async ({ page }) => {
  await page.goto('fa/nothing-here/');
  await expect(page).toHaveURL(/\/MiMynd\/fa\/404\/$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('h1')).toHaveText('این صفحه از ذهنمان پرید.');
  await page.goto('nothing-here/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveURL(/nothing-here\/$/);
});

test('Word List shows Persian words and forgives how they are typed', async ({ page }) => {
  await serveSource(page);
  await page.goto('fa/games/word-list/');
  await page.locator('.ex-start').click();
  const list = page.locator('main ul li').filter({ hasText: /[\u0600-\u06ff]/ });
  await expect(list).toHaveCount(10);
  const shown = (await list.allTextContents()).map((w) => w.trim());
  expect(shown.join('')).not.toMatch(/[A-Za-z]/);
  await page.locator('.ex-action').click();
  await page.getByRole('dialog').locator('button').last().click();
  const field = page.locator('.ex-entry input');
  for (const word of shown.slice(0, 3)) {
    // As an Arabic keyboard writes it.
    await field.fill(word.replaceAll('ی', 'ي').replaceAll('ک', 'ك'));
    await field.press('Enter');
  }
  await page.locator('.ex-finish').click();
  await page.getByRole('dialog').locator('button').last().click();
  await expect.poll(async () => (await stored(page, 'word-list')).length).toBe(1);
  const [result] = (await stored(page, 'word-list')) as unknown as {
    r: { c: { lg?: string }; m: { f: number } };
  }[];
  expect(result!.r.c.lg).toBe('fa');
  expect(result!.r.m.f).toBe(3);
});

test('Name and Face: Persian names, and a choice of Iranian or other actors', async ({ page }) => {
  await serveSource(page);
  const stub = fs.readFileSync('public/icon-192.png');
  await page.route('https://image.tmdb.org/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: stub }),
  );
  await page.goto('fa/games/name-face/');
  await page.locator('.ex-start').click();
  await expect(page.locator('[data-name]')).toHaveText(/^[\u0600-\u06ff\u200c]+$/);

  await page.goto('fa/games/name-face/');
  await page.locator('label', { hasText: 'چهره‌های مشهور' }).click();
  await page.locator('label', { has: page.locator('input[value="own"]') }).click();
  await page.locator('.ex-start').click();
  const people = JSON.parse(fs.readFileSync('src/content/people/fa.json', 'utf8')).people as {
    id: number;
    name: string;
  }[];
  for (let i = 0; i < 6; i++) {
    const id = Number(await page.locator('[data-person]').getAttribute('data-person'));
    const person = people.find((p) => p.id === id);
    expect(person, String(id)).toBeDefined();
    await page.locator('.ex-pick', { hasText: person!.name }).click();
    await expect(page.locator('[data-feedback]')).toHaveClass(/text-accent/);
    await page.locator('.ex-action').click();
  }
  await expect.poll(async () => (await stored(page, 'name-face')).length).toBe(1);
  expect((await stored(page, 'name-face'))[0]!.r.c).toMatchObject({ m: 'recall', lg: 'fa' });

  // English keeps the common list and shows no choice.
  await page.goto('games/name-face/');
  await page.getByText('Famous faces', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Show 6 famous faces' })).toBeVisible();
  await expect(page.locator('input[name="ff-group"]')).toHaveCount(0);
});
