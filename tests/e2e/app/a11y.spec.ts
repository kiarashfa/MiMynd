// Accessibility of the app screens beyond the shared home and 404 checks: axe (WCAG 2.2 AA) in
// light and dark, on each Speed Math state.

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ timeout: 120_000 });

async function audit(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return result.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
}

for (const scheme of ['light', 'dark'] as const) {
  test(`practice and Speed Math pass axe, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('practice/');
    expect(await audit(page)).toEqual([]);

    await page.goto('games/speed-math/');
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    expect(await audit(page)).toEqual([]);

    await page.getByText('10', { exact: true }).click();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('[data-current]')).toBeVisible({ timeout: 6000 });
    expect(await audit(page)).toEqual([]);

    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
    expect(await audit(page)).toEqual([]);

    // The question asked over a run.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Leave this exercise?' })).toBeVisible();
    expect(await audit(page)).toEqual([]);
  });

  test(`Home, the plan, Read Aloud and the self-check pass axe, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await expect(page.getByText("Today's plan", { exact: true })).toBeVisible();
    expect(await audit(page)).toEqual([]);

    await page.goto('play/');
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    expect(await audit(page)).toEqual([]);

    await page.goto('games/read-aloud/');
    await page.getByRole('button', { name: 'Show the passage' }).click();
    await expect(page.getByRole('button', { name: 'Done' })).toBeVisible();
    // Every passage names its book, author, year and chapter.
    await expect(page.locator('#ra-title + p')).toHaveText(
      /^[^,]+(, translated by [^,]+)?(, \d{4})? · \S/,
    );
    expect(await audit(page)).toEqual([]);

    await page.goto('games/self-check/');
    expect(await audit(page)).toEqual([]);
    await page.getByRole('button', { name: 'Begin' }).click();
    await page.getByRole('button', { name: 'Skip this part' }).click();
    await page.getByRole('button', { name: 'Go' }).click();
    await expect(page.getByRole('list', { name: 'Color words' })).toBeVisible();
    expect(await audit(page)).toEqual([]);
  });
}

// Every page of the built site, as a first visit (cookie bar open) and after an answer, in both
// themes. Island pages are checked once their content has rendered.
const PAGES = [
  './',
  'about/',
  'learn/',
  'learn/faq/',
  'learn/glossary/',
  'learn/habit-tips/',
  'learn/how-it-works/',
  'learn/the-idea/',
  'learn/three-pillars/',
  'play/',
  'practice/',
  'progress/',
  'puzzle/',
  'user/',
  'worksheets/',
  'worksheets/?exercise=sudoku',
  'worksheets/?exercise=read-aloud',
  'games/go-no-go/',
  'games/n-back/',
  'games/name-face/',
  'games/picture-recall/',
  'games/read-aloud/',
  'games/self-check/',
  'games/spatial-span/',
  'games/speed-math/',
  'games/trail-making/',
  'games/visual-search/',
  'games/rule-switch/',
  'games/word-list/',
];

test.describe('first visit', () => {
  // A first visit: no cookie answer stored yet.
  test.use({ storageState: { cookies: [], origins: [] } });
  for (const scheme of ['light', 'dark'] as const) {
    test(`every page passes axe with the cookie bar open and closed, ${scheme}`, async ({
      page,
    }) => {
      test.setTimeout(240_000);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      const found: string[] = [];
      for (const [i, path] of PAGES.entries()) {
        await page.goto(path);
        await expect(page.locator('main')).toBeVisible();
        await page.waitForLoadState('networkidle');
        if (i === 0) await expect(page.locator('[data-consent]')).toBeVisible();
        found.push(...(await audit(page)).map((v) => `${path} ${v}`));
        if (i === 0) {
          await page.getByRole('button', { name: 'Reject' }).click();
          await expect(page.locator('[data-consent]')).toBeHidden();
          found.push(...(await audit(page)).map((v) => `${path} (answered) ${v}`));
        }
      }
      expect(found).toEqual([]);
    });

    test.describe('in a browser set to Persian', () => {
      test.use({ locale: 'fa-IR' });
      test(`the offer of Persian passes axe, ${scheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        await page.goto('./');
        await expect(page.locator('[data-offer]')).toBeVisible();
        expect(await audit(page)).toEqual([]);
        await page.locator('[data-offer] a').click();
        await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
        await expect(page.locator('[data-consent]')).toBeVisible();
        expect(await audit(page)).toEqual([]);
        await page.locator('[data-consent-choice="denied"]').click();
        await page.locator('[data-menu-button]').click();
        expect(await audit(page)).toEqual([]);
      });
    });
  }
});
