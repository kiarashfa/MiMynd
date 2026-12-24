// Print worksheets in the built site: the options, the preview, and the pages as they come out of
// the printer on A4 and US Letter.

import { expect, test, type Page } from '@playwright/test';
import { callSource, serveSource } from '../helpers/source.ts';

const pick = (page: Page, group: string, choice: string) =>
  page.getByRole('group', { name: group, exact: true }).getByText(choice, { exact: true }).click();
const preview = (page: Page) => page.getByRole('img', { name: 'Preview of the first sheet' });

/** The sheets as printed: number, and each problem with its own number. */
const printed = (page: Page) =>
  page.locator('.print').evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>('[data-sheet]')].map((s) => ({
      number: s.dataset['sheet'] as string,
      problems: [...s.querySelectorAll<HTMLElement>('[data-problem]')].map((r) => ({
        n: Number(r.querySelector('.badge')?.textContent),
        text: (r.querySelector('.sum')?.textContent ?? '').replace(/\s/g, ''),
      })),
    })),
  );
const answers = (page: Page) =>
  page
    .locator('.print')
    .evaluate((el) =>
      Object.fromEntries(
        [...el.querySelectorAll<HTMLElement>('[data-key]')].map((k) => [
          k.dataset['key'] as string,
          [...k.querySelectorAll('[data-answer]')].map((a) => [
            Number(a.querySelector('.n')?.textContent),
            Number(a.querySelector('em')?.textContent),
          ]),
        ]),
      ),
    );
function solve(text: string): number {
  const [, a, sign, b] = text.match(/^(\d+)([+−×÷])(\d+)=$/) ?? [];
  const [x, y] = [Number(a), Number(b)];
  return sign === '+' ? x + y : sign === '−' ? x - y : sign === '×' ? x * y : x / y;
}

test('options change the sheets, and every answer stands under its sheet number', async ({
  page,
}) => {
  await page.goto('worksheets/');
  await expect(page.getByText('2 pages: 1 sheet and 1 page of answers.')).toBeVisible();
  await pick(page, 'Sheets', '5');
  await pick(page, 'Operations', '÷');
  await pick(page, 'Teens', 'On');
  await expect(page.getByText('6 pages: 5 sheets and 1 page of answers.')).toBeVisible();
  // The choices show as chosen, and the pages to print are there at once.
  const chosen = (group: string, name: string) =>
    expect(page.getByRole('group', { name: group, exact: true }).getByLabel(name)).toBeChecked();
  await chosen('Sheets', '5');
  await chosen('Teens', 'On');
  await chosen('Operations', 'divided by');
  await pick(page, 'Sheets', '10');
  await expect(page.locator('.print-page')).toHaveCount(11, { timeout: 1 });
  // Safari does not move the focus to a radio button that is clicked.
  await page.getByRole('radio', { name: '10', exact: true }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.print-page')).toHaveCount(6, { timeout: 1 });
  await chosen('Sheets', '5');
  await expect(preview(page)).toContainText('All four operations, with teens · 50 problems');

  const sheets = await printed(page);
  const key = await answers(page);
  expect(new Set(sheets.map((s) => s.number)).size).toBe(5);
  expect(Object.keys(key).sort()).toEqual(sheets.map((s) => s.number).sort());
  for (const s of sheets) {
    expect(s.problems.map((p) => p.n)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    expect(key[s.number]).toEqual(s.problems.map((p) => [p.n, solve(p.text)]));
  }

  // Without answers only the sheets are left, and they stay the same sheets.
  await pick(page, 'Answers', 'Off');
  await expect(page.getByText('5 pages, no answers.')).toBeVisible();
  expect(await answers(page)).toEqual({});
  expect(await printed(page)).toEqual(sheets);
  await page.getByRole('button', { name: 'New problems' }).click();
  expect((await printed(page))[0]?.number).not.toBe(sheets[0]?.number);
});

test('the last operation stays, teens need plus or minus, large print has 20 problems', async ({
  page,
}) => {
  await page.goto('worksheets/');
  for (const sign of ['+', '−', '×']) await pick(page, 'Operations', sign);
  await expect(page.getByRole('checkbox', { name: 'times' })).toBeChecked();
  await expect(preview(page)).toContainText('Multiplication · 50 problems');
  await expect(page.getByRole('group', { name: 'Teens' }).getByLabel('On')).toBeDisabled();
  await pick(page, 'Large print', 'On');
  await expect(page.getByText('Large print has 20 problems on a sheet.')).toBeVisible();
  await expect(preview(page).locator('[data-problem]')).toHaveCount(20);
  await pick(page, 'Large print', 'Off');
  await expect(preview(page).locator('[data-problem]')).toHaveCount(50);
});

test('starts from your own mix, and nothing is recorded', async ({ page }) => {
  await serveSource(page);
  await page.goto('games/speed-math/');
  await callSource(page, 'data/results.ts', 'recordResult', {
    g: 'speed-math',
    c: { f: 'sheet', n: 20, l: 1, s: 'x' },
    m: { ms: 60_000, ft: 1, w: 0, pz: 0 },
    im: 'keyboard',
    pace: 'standard',
    ok: true,
  });
  await page.getByRole('link', { name: 'Print worksheets' }).click();
  await expect(page.getByRole('heading', { name: 'Print worksheets' })).toBeVisible();
  await expect(preview(page)).toContainText('Addition · 50 problems');
  await page.evaluate(() => (window.print = () => (document.title = 'printed')));
  await page.getByRole('button', { name: 'Print', exact: true }).click();
  await expect(page).toHaveTitle('printed');
  expect(await callSource<unknown[]>(page, 'data/results.ts', 'listAllResults')).toHaveLength(1);
  await page.goto('practice/');
  await page.getByRole('link', { name: /^Print worksheets/ }).click();
  await expect(page).toHaveURL(/\/worksheets\/$/);
});

const PAPER = { A4: [190, 277], Letter: [195.9, 259.4] } as const;

for (const paper of ['A4', 'Letter'] as const)
  test(`one page for each sheet and nothing cut off, on ${paper}`, async ({
    page,
    browserName,
  }) => {
    test.slow();
    await page.goto('worksheets/');
    await pick(page, 'Operations', '÷');
    await pick(page, 'Teens', 'On');
    const px = (mm: number) => Math.floor((mm * 96) / 25.4);
    for (const [problems, large] of [
      ['50', 'Off'],
      ['20', 'Off'],
      ['20', 'On'],
    ] as const)
      for (const sheets of ['1', '5', '10']) {
        const where = `${problems} problems, large print ${large}, ${sheets} sheets`;
        await pick(page, 'Large print', 'Off');
        await pick(page, 'Problems', problems);
        await pick(page, 'Large print', large);
        await pick(page, 'Sheets', sheets);
        // Only Chrome can write a PDF from a test.
        if (browserName === 'chromium') {
          const pdf = (await page.pdf({ format: paper })).toString('latin1');
          expect(pdf.match(/\/Type\s*\/Page\b/g), where).toHaveLength(Number(sheets) + 1);
        }

        // Laid out as on paper: everything stays inside its page and nothing touches.
        await page.emulateMedia({ media: 'print' });
        await page.setViewportSize({ width: px(PAPER[paper][0]), height: px(PAPER[paper][1]) });
        const flaws = await page.locator('.print').evaluate((el) => {
          const out: string[] = [];
          for (const sheet of el.querySelectorAll<HTMLElement>('.paper')) {
            const page = sheet.getBoundingClientRect();
            const foot = sheet.querySelector('.foot')!.getBoundingClientRect();
            const head = sheet.querySelector('.head')!.getBoundingClientRect();
            if (foot.bottom > page.bottom + 0.5) out.push('footer cut off');
            if (sheet.scrollWidth > sheet.clientWidth) out.push('too wide');
            for (const x of sheet.querySelectorAll('.row, .answer')) {
              const r = x.getBoundingClientRect();
              if (r.top < head.bottom || r.bottom > foot.top) out.push('outside its area');
              if (r.right > page.right || r.left < page.left) out.push('off the page');
            }
            for (const row of sheet.querySelectorAll('.row')) {
              const box = row.querySelector('.box')!.getBoundingClientRect();
              const badge = row.querySelector('.badge')!.getBoundingClientRect();
              const sum = document.createRange();
              sum.selectNodeContents(row.querySelector('.sum')!);
              const text = sum.getBoundingClientRect();
              if (box.height < 33.5) out.push(`box ${box.height}`);
              if (box.left - text.right < 7)
                out.push(`space before the box ${box.left - text.right}`);
              if (text.left - badge.right < 6)
                out.push(`number too close ${text.left - badge.right}`);
              const below = row.nextElementSibling?.querySelector('.box')?.getBoundingClientRect();
              if (below && below.top - box.bottom < 4) out.push('boxes too close');
            }
          }
          return [...new Set(out)];
        });
        expect(flaws, where).toEqual([]);
        await page.emulateMedia({ media: null });
        await page.setViewportSize({ width: 1280, height: 720 });
      }
  });
