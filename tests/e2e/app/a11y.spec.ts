// Accessibility of the app screens beyond the shared home and 404 checks: axe (WCAG 2.2 AA) in
// light and dark, on each Speed Math state.

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ timeout: 60_000 });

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

    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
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
