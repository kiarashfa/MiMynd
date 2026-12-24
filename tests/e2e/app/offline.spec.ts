import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// The WebKit projects block it for the other specs (see playwright.config.ts).
test.use({ serviceWorkers: 'allow' });

test('the service worker precaches the app, which then loads offline', async ({
  page,
  context,
}) => {
  await page.goto('./');
  const info = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    // Wait until the first install has filled the precache.
    for (let i = 0; i < 50 && !navigator.serviceWorker.controller; i++)
      await new Promise((r) => setTimeout(r, 100));
    return { scope: reg.scope, caches: await caches.keys() };
  });
  expect(new URL(info.scope).pathname).toBe('/MiMynd/');
  expect(info.caches.length).toBeGreaterThan(0);
  for (const name of info.caches) expect(name).toMatch(/^kfa-offline\/mimynd\//);

  await context.setOffline(true);
  await page.reload();
  await expect(page).toHaveTitle('MiMynd');
  // Every part of the app opens without a connection, and an exercise runs.
  for (const [path, heading] of [
    ['practice/', 'Practice'],
    ['puzzle/', 'Daily puzzle'],
    ['progress/', 'Progress'],
    // A first visit: the welcome stands in for the page title once the page has started.
    ['user/', 'Welcome to MiMynd'],
    ['learn/', 'Learn'],
    ['about/', 'About MiMynd'],
  ]) {
    await page.goto(path as string);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }
  await page.goto('games/speed-math/');
  await page.getByText('10', { exact: true }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('[data-current]')).toBeVisible({ timeout: 6000 });
  await context.setOffline(false);
});

// The update flow needs a second deploy: these tests serve their own copy of the build on another
// port and change that copy's service worker, as a new release would.
test.describe('updates', () => {
  const port = 4391;
  const origin = `http://127.0.0.1:${port}/MiMynd/`;
  let dir = '';
  let server: ChildProcess | undefined;

  test.beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimynd-update-'));
    fs.cpSync('dist', dir, { recursive: true });
    server = spawn(
      process.execPath,
      ['tests/e2e/standards/serve.mjs', dir, '/MiMynd/', String(port)],
      {
        stdio: 'ignore',
      },
    );
    for (let i = 0; i < 50; i++) {
      const up = await fetch(origin).then(
        (r) => r.ok,
        () => false,
      );
      if (up) break;
      await new Promise((r) => setTimeout(r, 100));
    }
  });

  test.afterAll(() => {
    server?.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  // A returning visitor who answered the cookie bar already (this address has no stored answer yet).
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem('kfa-consent', JSON.stringify({ v: 1, analytics: 'denied' })),
    );
  });

  // The first visit installs the worker; from the next load on, it controls the page.
  async function installed(page: Page) {
    await page.goto(origin);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  }

  async function deployNext(page: Page, mark: string) {
    fs.appendFileSync(path.join(dir, 'sw.js'), `\n// ${mark}\n`);
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
  }

  test('a new version waits for the visitor and stays hidden during an exercise', async ({
    page,
  }) => {
    await installed(page);
    const prompt = page.locator('[data-update]');
    await expect(prompt).toBeHidden();

    await deployNext(page, 'second build');
    await expect(prompt).toBeVisible({ timeout: 15_000 });
    await expect(prompt.getByText('A new version of MiMynd is ready.')).toBeVisible();

    // While an exercise runs, the prompt is out of the way.
    await page.evaluate(() => (document.body.dataset.focus = ''));
    await expect(prompt).toBeHidden();
    await page.evaluate(() => delete document.body.dataset.focus);
    await expect(prompt).toBeVisible();

    // Update now hands over to the waiting version and reloads once.
    await Promise.all([
      page.waitForEvent('load'),
      prompt.getByRole('button', { name: 'Update now' }).click(),
    ]);
    await expect(page.locator('[data-update]')).toBeHidden();
    const waiting = await page.evaluate(
      async () => !!(await navigator.serviceWorker.getRegistration())?.waiting,
    );
    expect(waiting).toBe(false);
  });

  test('on a phone the buttons sit below the text, and Later hides the prompt', async ({
    page,
  }) => {
    // No entrance animation, so the measured places are final.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await installed(page);
    await deployNext(page, 'third build');
    const prompt = page.locator('[data-update]');
    await expect(prompt).toBeVisible({ timeout: 15_000 });
    for (const width of [360, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      const text = (await prompt.locator('p').boundingBox())!;
      const now = (await prompt.getByRole('button', { name: 'Update now' }).boundingBox())!;
      const later = (await prompt.getByRole('button', { name: 'Later' }).boundingBox())!;
      expect(now.y).toBeGreaterThanOrEqual(text.y + text.height);
      expect(later.y).toBe(now.y);
    }
    await prompt.getByRole('button', { name: 'Later' }).click();
    await expect(prompt).toBeHidden();
  });
});
