// The /user page: settings that apply everywhere, the profile, saving and restoring a copy,
// deleting everything, the backup reminder and relaxed pace.

import fs from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { callSource, seedProfile, serveSource } from '../helpers/source.ts';
import { openSection } from '../helpers/you.ts';

test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ page }) => {
  await serveSource(page);
});

async function sessions(page: Page): Promise<number> {
  const a = await callSource<{ sessions: unknown[] }>(page, 'data/sessions.ts', 'listActivity');
  return a.sessions.length;
}

async function addSessions(page: Page, n: number) {
  for (let i = 0; i < n; i++)
    await callSource(page, 'data/sessions.ts', 'recordSession', {
      m: 'standard',
      g: ['speed-math', 'read-aloud'],
    });
}

test('display settings apply at once and on every page after a reload', async ({ page }) => {
  await page.goto('user/');
  const main = page.getByRole('main');
  await main.getByText('Dark', { exact: true }).click();
  await main.getByText('High contrast').click();
  await main.locator('label', { has: page.getByRole('radio', { name: '150%' }) }).click();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(html).toHaveAttribute('data-contrast', 'more');
  await page.goto('practice/');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(html).toHaveAttribute('style', /font-size: 150%/);
  await page.goto('user/?section=appearance');
  await expect(page.getByRole('main').getByRole('radio', { name: 'Dark' })).toBeChecked();
});

test('the name greets you on Home', async ({ page }) => {
  await seedProfile(page);
  await page.goto('user/?section=profile');
  await page.getByRole('button', { name: 'Change your picture' }).click();
  await page.getByLabel(/Your name/).fill('Sam');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Profile' }).getByText('Sam', { exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-menu-button] [data-profile-name]')).toHaveText('Sam');
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/, Sam\.$/);
});

test('save a copy, delete everything, then restore it by adding and by replacing', async ({
  page,
}, info) => {
  await page.goto('./');
  await addSessions(page, 2);
  await page.goto('user/?section=data');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const file = info.outputPath('save.json');
  await (await download).saveAs(file);
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(saved).toMatchObject({ app: 'mimynd', format: 1 });
  expect(saved.events).toHaveLength(2);
  await expect(page.getByText(/Last copy saved:/)).toBeVisible();

  await openSection(page, 'Account');
  await page.getByRole('button', { name: 'Delete all data' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page).toHaveURL(/\/MiMynd\/$/);
  expect(await sessions(page)).toBe(0);

  await seedProfile(page);
  await page.goto('user/?section=data');
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByText('2 new entries added from 2.')).toBeVisible();
  expect(await sessions(page)).toBe(2);
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByText('0 new entries added from 2.')).toBeVisible();
  expect(await sessions(page)).toBe(2);

  await addSessions(page, 3);
  expect(await sessions(page)).toBe(5);
  await page.getByText('Replace this device').click();
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByText('Restored 2 entries.')).toBeVisible();
  expect(await sessions(page)).toBe(2);
});

test('a file that is not a save file changes nothing', async ({ page }, info) => {
  await page.goto('./');
  await addSessions(page, 1);
  const bad = info.outputPath('bad.json');
  fs.writeFileSync(bad, JSON.stringify({ hello: 'world' }));
  await page.goto('user/?section=data');
  await page.getByText('Replace this device').click();
  await page.locator('input[type=file]').setInputFiles(bad);
  await expect(
    page.getByText('This is not a MiMynd save file, so nothing was changed.'),
  ).toBeVisible();
  expect(await sessions(page)).toBe(1);
});

test('Home reminds you to save a copy after three sessions, and Later hides it', async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Save a copy of your progress' })).toHaveCount(0);
  await addSessions(page, 3);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Save a copy of your progress' })).toBeVisible();
  await page.getByRole('button', { name: 'Later' }).click();
  await page.reload();
  await expect(page.getByText("Today's plan", { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Save a copy of your progress' })).toHaveCount(0);
});

test('relaxed pace hides the running clock and is stored with the result', async ({ page }) => {
  await page.goto('user/');
  await page.getByText('Relaxed', { exact: true }).click();
  await page.getByText('Start a vacation').click();
  await expect(page.getByText(/On vacation since/)).toBeVisible();
  await page.goto('games/speed-math/');
  await page.getByText('10', { exact: true }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  const current = page.locator('[data-current]');
  await expect(current).toBeVisible({ timeout: 6000 });
  await expect(page.getByText(/^\d:\d\d$/)).toHaveCount(0);
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`${i + 1} of 10`, { exact: true })).toBeVisible();
    const [x, y, op] = await Promise.all(
      ['data-a', 'data-b', 'data-op'].map((k) => current.getAttribute(k)),
    );
    const answer =
      op === '+'
        ? Number(x) + Number(y)
        : op === '-'
          ? Number(x) - Number(y)
          : op === 'x'
            ? Number(x) * Number(y)
            : Number(x) / Number(y);
    await page.waitForTimeout(320);
    await page.keyboard.type(String(answer));
  }
  await expect(page.getByRole('heading', { level: 2, name: /Result/ })).toBeVisible();
  const results = await callSource<{ r: { pace: string } }[]>(
    page,
    'data/results.ts',
    'listResults',
    'speed-math',
  );
  expect(results[0]?.r.pace).toBe('relaxed');
});

for (const profile of [false, true]) {
  for (const contrast of [false, true]) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`the /user ${profile ? 'profile' : 'welcome'} passes axe, ${scheme}${contrast ? ', high contrast' : ''}`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        if (profile) await seedProfile(page);
        await page.goto(profile ? 'user/?section=appearance' : 'user/');
        if (contrast) await page.getByRole('main').getByText('High contrast').click();
        // Audit from the top: a click on a lower control scrolls the page, and axe then reports
        // the targets parked under the sticky top bar as obscured.
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(
          page.getByRole('heading', { name: profile ? 'Appearance' : 'Settings' }),
        ).toBeVisible();
        const result = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(
          result.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`)),
        ).toEqual([]);
        if (contrast) {
          await page.goto('./');
          const home = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze();
          expect(
            home.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`)),
          ).toEqual([]);
        }
      });
    }
  }
}

test('Sign out with nothing connected warns, then returns to the welcome', async ({ page }) => {
  await page.goto('./');
  await addSessions(page, 1);
  await page.goto('user/?section=account');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sign out of this browser?' });
  await expect(dialog).toContainText('Save a copy first');
  await dialog.getByRole('button', { name: 'Stay signed in' }).click();
  expect(await sessions(page)).toBe(1);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await dialog.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/MiMynd\/$/);
  expect(await sessions(page)).toBe(0);
  await page.goto('user/');
  await expect(page.getByRole('heading', { name: 'Welcome to MiMynd' })).toBeVisible();
});
