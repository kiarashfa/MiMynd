// The puzzles, trails and passages on paper, in the built site: every answer is worked out again
// from what is printed, and every page is measured as it comes out of the printer.

import { expect, test, type Page } from '@playwright/test';

// Many long tests that share nothing: they run side by side.
test.describe.configure({ mode: 'parallel' });

const choose = (page: Page, exercise: string) =>
  page.getByRole('group', { name: 'Exercise' }).getByText(exercise, { exact: true }).click();
const pick = (page: Page, group: string, choice: string) =>
  page.getByRole('group', { name: group, exact: true }).getByText(choice, { exact: true }).click();
const preview = (page: Page) => page.getByRole('img', { name: 'Preview of the first sheet' });
const go = (page: Page, exercise: string, lang = '') =>
  page.goto(`${lang}worksheets/?exercise=${exercise}`);

/** For every sheet number: what `item` reads from the puzzles, and `answer` from the answers. */
const read = (page: Page, item: string, answer: string) =>
  page.locator('.print').evaluate(
    (el, [item, answer]) => {
      const text = (x: Element) =>
        x.getAttribute('data-grid') ?? (x.textContent ?? '').replace(/\s+/g, ' ').trim();
      const list = (root: Element, part: string, inner: string) =>
        [...root.querySelectorAll(part)].map((x) => [...x.querySelectorAll(inner)].map(text));
      const sheets = [...el.querySelectorAll<HTMLElement>('[data-sheet]')].map((s) => ({
        number: s.dataset['sheet'] as string,
        items: list(s, '[data-item]', item as string),
      }));
      const keys = [...el.querySelectorAll<HTMLElement>('[data-key]')].map((k) => ({
        number: k.dataset['key'] as string,
        items: list(k, '[data-answer]', answer as string),
      }));
      return { sheets, keys };
    },
    [item, answer],
  );

test('Mini Sudoku: every solution is complete and fits its puzzle', async ({ page }) => {
  await go(page, 'sudoku');
  await expect(page.getByText('2 pages: 1 sheet and 1 page of answers.')).toBeVisible();
  for (const [size, sheets] of [
    ['6 by 6', '1'],
    ['4 by 4', '5'],
  ] as const) {
    await pick(page, 'Size', size);
    await pick(page, 'Sheets', sheets);
    const n = Number(size[0]);
    const found = await read(page, 'svg', 'svg');
    expect(found.keys.map((k) => k.number)).toEqual(found.sheets.map((s) => s.number));
    expect(found.sheets).toHaveLength(Number(sheets));
    found.sheets.forEach((s, i) => {
      expect(s.items).toHaveLength(4);
      s.items.forEach(([puzzle = ''], k) => {
        const solution = found.keys[i]?.items[k]?.[0] ?? '';
        expect(solution).toHaveLength(n * n);
        const all = [...'123456'.slice(0, n)].join('');
        for (let r = 0; r < n; r++) {
          expect([...solution.slice(r * n, r * n + n)].sort().join('')).toBe(all);
          const column = [...solution].filter((_, c) => c % n === r);
          expect(column.sort().join('')).toBe(all);
        }
        for (const [c, v] of [...puzzle].entries())
          if (v !== '0') expect(solution[c], `cell ${c}`).toBe(v);
      });
    });
  }
  // Ten sheets: the answers take two pages, so they stay readable.
  await pick(page, 'Sheets', '10');
  await expect(page.getByText('12 pages: 10 sheets and 2 pages of answers.')).toBeVisible();
  await expect(page.locator('.print-page')).toHaveCount(12);
  await pick(page, 'Answers', 'Off');
  await expect(page.locator('.print-page')).toHaveCount(10);
});

test('Number Pattern and Make the Target: the answers belong to what is printed', async ({
  page,
}) => {
  await go(page, 'pattern');
  await pick(page, 'Sheets', '5');
  const rows = await read(page, '.node', 'em');
  expect(rows.sheets).toHaveLength(5);
  // Two rules that can be told from the numbers alone: the same step, and times the same number.
  let told = 0;
  for (const [i, s] of rows.sheets.entries()) {
    expect(s.items).toHaveLength(10);
    for (const [k, shown] of s.items.entries()) {
      const v = shown.map(Number);
      expect(v).toHaveLength(5);
      const next = Number(rows.keys[i]?.items[k]?.[0]);
      const steps = v.slice(1).map((x, j) => x - v[j]!);
      const ratio = v[1]! / v[0]!;
      if (steps.every((d) => d === steps[0])) expect(next).toBe(v[4]! + steps[0]!);
      else if (v.slice(1).every((x, j) => x === v[j]! * ratio)) expect(next).toBe(v[4]! * ratio);
      else continue;
      told++;
    }
  }
  expect(told).toBeGreaterThan(20);

  await choose(page, 'Make the Target');
  await pick(page, 'Level', 'Hard');
  // The number of sheets stays when another exercise is chosen.
  const targets = await read(page, '.tile, .goal b', '.steps > span');
  expect(targets.sheets).toHaveLength(5);
  for (const [i, s] of targets.sheets.entries()) {
    expect(s.items).toHaveLength(8);
    for (const [k, shown] of s.items.entries()) {
      const numbers = shown.map(Number);
      const target = numbers.pop();
      expect(numbers).toHaveLength(5);
      const steps = targets.keys[i]?.items[k] ?? [];
      let last = NaN;
      for (const step of steps) {
        const [, a, sign, b, result] = step.match(/^(\d+) ([+−×]) (\d+) = (\d+),?$/) ?? [];
        for (const x of [Number(a), Number(b)]) {
          expect(numbers).toContain(x);
          numbers.splice(numbers.indexOf(x), 1);
        }
        last = Number(result);
        const [x, y] = [Number(a), Number(b)];
        expect(sign === '+' ? x + y : sign === '−' ? x - y : x * y).toBe(last);
        numbers.push(last);
      }
      expect(last).toBe(target);
    }
  }
});

test('Trail Making has both trails with their own time, Read Aloud one time table', async ({
  page,
}) => {
  await go(page, 'trail-making');
  await expect(page.getByText('1 page.', { exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Answers' })).toHaveCount(0);
  await expect(preview(page).locator('[data-trail]')).toHaveCount(2);
  await expect(preview(page).getByText('Time', { exact: true })).toHaveCount(2);
  await pick(page, 'Large print', 'On');
  await expect(page.getByText('2 pages, two for each sheet.')).toBeVisible();
  await expect(preview(page).locator('[data-trail]')).toHaveCount(1);
  await expect(page.locator('.print [data-trail]')).toHaveCount(2);

  await choose(page, 'Read Aloud');
  await expect(page.getByText('Large print has short and medium passages.')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Long' })).toBeDisabled();
  await pick(page, 'Large print', 'Off');
  await pick(page, 'Length', 'Long');
  await pick(page, 'Passage difficulty', '1');
  await pick(page, 'Sheets', '10');
  await expect(page.getByText('11 pages: 10 passages and the time table.')).toBeVisible();
  const passages = await page
    .locator('.print [data-passage]')
    .evaluateAll((all) => all.map((x) => (x as HTMLElement).dataset['passage']));
  expect(new Set(passages).size).toBe(10);
  await expect(preview(page)).toContainText(/Long passage · \d+ words/);
  await expect(page.locator('.print [data-times]')).toHaveCount(3);
  await pick(page, 'Time table', 'Off');
  await expect(page.locator('.print [data-times]')).toHaveCount(0);
  await expect(page.locator('.print-page')).toHaveCount(10);
});

test('every start screen leads to its own sheets and back', async ({ page }) => {
  for (const [path, exercise, back] of [
    ['games/speed-math/', 'Speed Math', 'Speed Math'],
    ['games/trail-making/', 'Trail Making', 'Trail Making'],
    ['games/read-aloud/', 'Read Aloud', 'Read Aloud'],
    ['puzzle/', /^(Mini Sudoku|Number Pattern|Make the Target)$/, 'Daily puzzle'],
  ] as const) {
    await page.goto(path);
    await page.getByRole('link', { name: 'Print worksheets' }).click();
    await expect(page.getByRole('radio', { name: exercise, checked: true })).toHaveCount(1);
    await page.getByRole('main').getByRole('link', { name: back, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${path}$`));
  }
  // Exercises without a paper version have no such row.
  await page.goto('games/n-back/');
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Print worksheets' })).toHaveCount(0);
});

test('Practice has the worksheets beside its title, in reach on every screen', async ({ page }) => {
  for (const [width, words] of [
    [360, 'Print'],
    [1280, 'Print worksheets'],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('practice/');
    const link = page.getByRole('link', { name: 'Print worksheets' });
    await expect(link).toHaveCount(1);
    await expect(link.getByText(words, { exact: true })).toBeVisible();
    await expect(link).toBeInViewport({ ratio: 1 });
    const box = await link.boundingBox();
    const title = await page.getByRole('heading', { level: 1 }).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.y).toBeLessThan(title!.y + title!.height);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
  }
});

test('Persian sheets: sums and rows run from left to right, all in Persian digits', async ({
  page,
}) => {
  /** Whether the parts of every match stand in this order from the left. */
  const inOrder = (row: string, ...parts: string[]) =>
    page.locator(row).evaluateAll(
      (rows, parts) =>
        rows.length > 0 &&
        rows.every((r) => {
          const at = parts.flatMap((p) =>
            [...r.querySelectorAll(p)].map((x) => x.getBoundingClientRect().left),
          );
          return at.length >= parts.length && at.every((x, i) => i === 0 || x > at[i - 1]!);
        }),
      parts,
    );
  const text = () => page.locator('.print').evaluate((el) => el.textContent ?? '');
  await go(page, 'speed-math', 'fa/');
  await expect(page.locator('.print .paper').first()).toBeAttached();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print .brand').first()).toHaveText('ذهن من');
  await expect(page.locator('.print .foot').first()).toContainText('kiarashfa.github.io/MiMynd/fa');
  // The number of the problem stands on the right, where a Persian line starts.
  expect(
    await inOrder(
      '.print [data-problem]',
      '.a',
      '.sign:not(.equals)',
      '.b',
      '.equals',
      '.box',
      '.badge',
    ),
  ).toBe(true);
  // Every sum is right, read from the left.
  const value = (s: string) => Number(s.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf)));
  const sums = await page.locator('.print .sum').allInnerTexts();
  const answers = await page.locator('.print [data-answer] em').allInnerTexts();
  expect(sums).toHaveLength(answers.length);
  sums.forEach((sum, i) => {
    const [, a, sign, b] = /^([۰-۹]+)\s*([+−×÷])\s*([۰-۹]+)\s*=$/.exec(sum) ?? [];
    const [x, y] = [value(a!), value(b!)];
    const right = { '+': x + y, '−': x - y, '×': x * y, '÷': x / y }[sign!];
    expect(value(answers[i]!), sum).toBe(right);
  });

  await go(page, 'pattern', 'fa/');
  await expect(page.locator('.print .chain').first()).toBeAttached();
  expect(await inOrder('.print .chain', '.node', '.end', '.badge')).toBe(true);
  expect(await inOrder('.print .answer', '.rule', '.shown > span', 'em')).toBe(true);
  await go(page, 'target', 'fa/');
  await expect(page.locator('.print [data-item]').first()).toBeAttached();
  expect(await inOrder('.print [data-item]', '.tile', '.line', '.goal b', '.badge')).toBe(true);
  // The steps follow each other from the left too.
  expect(await inOrder('.print .steps', 'span')).toBe(true);
  expect(await text()).not.toMatch(/[0-9]/);
});

const PAPER = { A4: [190, 277], Letter: [195.9, 259.4] } as const;
/** Every choice that changes how a page is laid out. */
const LAYOUTS: Record<string, [string, string][]> = {
  sudoku: [
    ['Size', '6 by 6'],
    ['Size', '4 by 4'],
  ],
  pattern: [
    ['Level', 'Easy'],
    ['Level', 'Hard'],
  ],
  target: [
    ['Level', 'Easy'],
    ['Level', 'Hard'],
  ],
  'trail-making': [['Large print', 'Off']],
  // Speed Math has a test of its own in English (worksheets.spec.ts).
  'speed-math': [['Large print', 'Off']],
  'read-aloud': [
    ['Length', 'Short'],
    ['Length', 'Medium'],
    ['Length', 'Long'],
  ],
};

/** The same choices on the Persian page. */
const PERSIAN: Record<string, string> = {
  Size: 'اندازه',
  '6 by 6': '۶ در ۶',
  '4 by 4': '۴ در ۴',
  Level: 'سطح',
  Easy: 'آسان',
  Hard: 'سخت',
  Length: 'طول متن',
  Short: 'کوتاه',
  Medium: 'متوسط',
  Long: 'بلند',
  'Large print': 'چاپ درشت',
  Off: 'خاموش',
  On: 'روشن',
  Sheets: 'تعداد برگه',
  '1': '۱',
  '10': '۱۰',
};

for (const [paper, lang] of [
  ['A4', 'en'],
  ['Letter', 'en'],
  ['A4', 'fa'],
  ['Letter', 'fa'],
] as const)
  for (const [exercise, layouts] of Object.entries(LAYOUTS))
    test(`${exercise}: nothing cut off or touching, on ${paper}, ${lang}`, async ({
      page,
      browserName,
    }) => {
      test.slow();
      const own = (word: string) => (lang === 'fa' ? PERSIAN[word]! : word);
      await go(page, exercise, lang === 'fa' ? 'fa/' : '');
      const px = (mm: number) => Math.floor((mm * 96) / 25.4);
      const usual = page.viewportSize()!;
      for (const large of ['Off', 'On'])
        for (const [group, choice] of layouts)
          for (const sheets of ['1', '10']) {
            if (large === 'On' && choice === 'Long') continue;
            const where = `${choice}, large print ${large}, ${sheets} sheets`;
            await pick(page, own(group), own(choice));
            await pick(page, own('Large print'), own(large));
            await pick(page, own('Sheets'), own(sheets));
            await expect(page.locator('.print .paper').first()).toBeAttached();
            const count = await page.locator('.print-page').count();
            // Only Chrome can write a PDF from a test.
            if (browserName === 'chromium') {
              const pdf = (await page.pdf({ format: paper })).toString('latin1');
              expect(pdf.match(/\/Type\s*\/Page\b/g), where).toHaveLength(count);
            }
            await page.emulateMedia({ media: 'print' });
            await page.setViewportSize({ width: px(PAPER[paper][0]), height: px(PAPER[paper][1]) });
            const flaws = await page.locator('.print').evaluate((el) => {
              const out: string[] = [];
              const box = (x: Element) => x.getBoundingClientRect();
              for (const sheet of el.querySelectorAll<HTMLElement>('.paper')) {
                const page = box(sheet);
                const [head, foot] = [
                  box(sheet.querySelector('.head')!),
                  box(sheet.querySelector('.foot')!),
                ];
                if (foot.bottom > page.bottom + 0.5) out.push('footer cut off');
                if (sheet.scrollWidth > sheet.clientWidth) out.push('too wide');
                const parts = sheet.querySelectorAll(
                  '.how, [data-item], [data-item] > *, [data-answer], [data-answer] > *, svg:not(.top svg), .dot, .mark, .column, .note, table',
                );
                for (const x of parts) {
                  const r = box(x);
                  if (r.top < head.bottom - 0.5 || r.bottom > foot.top + 0.5)
                    out.push(`outside its area: ${x.className || x.tagName}`);
                  if (r.right > page.right + 0.5 || r.left < page.left - 0.5)
                    out.push(`off the page: ${x.className || x.tagName}`);
                }
                // Neighbors keep apart: rows, shapes and their labels, the text and the note.
                for (const group of [
                  '[data-item]',
                  '[data-answer]',
                  '.board > *',
                  '.reading > *',
                ]) {
                  const all = [...sheet.querySelectorAll(group)];
                  for (const [i, a] of all.entries())
                    for (const b of all.slice(i + 1)) {
                      if (a.parentElement !== b.parentElement) continue;
                      const [p, q] = [box(a), box(b)];
                      const over =
                        Math.min(p.right, q.right) - Math.max(p.left, q.left) > 0.5 &&
                        Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 0.5;
                      if (over) out.push(`touching: ${a.className} ${b.className}`);
                    }
                }
                for (const line of sheet.querySelectorAll('.steps, .rule, .key-name'))
                  if (
                    line.scrollWidth > line.clientWidth + 1 &&
                    getComputedStyle(line).display !== 'inline'
                  )
                    out.push('text too long');
              }
              return [...new Set(out)];
            });
            expect(flaws, where).toEqual([]);
            await page.emulateMedia({ media: null });
            await page.setViewportSize(usual);
          }
    });
