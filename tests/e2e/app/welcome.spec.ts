// The first visit to the You page: start with a picture and a name, or bring a save from a cloud
// or a file; and the pen on the profile picture that opens the full picker later.

import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { dropboxReturnScript, stubCloud } from '../cloud-stub.ts';
import { callSource, seedProfile, serveSource } from '../helpers/source.ts';

test.describe.configure({ timeout: 60_000 });

test.beforeEach(async ({ page }) => {
  await serveSource(page);
});

async function addSessions(page: Page, n: number) {
  for (let i = 0; i < n; i++)
    await callSource(page, 'data/sessions.ts', 'recordSession', {
      m: 'standard',
      g: ['speed-math'],
    });
}

/** Opens one section of the You page (they show one at a time). */
async function openSection(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('link', { name: new RegExp(`^${name}`) })
    .click();
}

test('a first visit opens with the welcome, and the settings stay within reach', async ({
  page,
}) => {
  await page.goto('user/');
  await expect(page.getByRole('heading', { name: 'Welcome to MiMynd' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start practicing' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your data' })).toHaveCount(0);
});

test('Start practicing stores the picture and name and leads to the plan', async ({ page }) => {
  await page.goto('user/');
  await page.locator('label', { has: page.getByRole('radio', { name: 'Moon' }) }).click();
  await page.getByLabel(/What should we call you/).fill('Sam');
  await page.getByRole('button', { name: 'Start practicing' }).click();
  await expect(page).toHaveURL(/\/MiMynd\/$/);
  const profile = await callSource<{ name: string; picture: { kind: string; id: string } }>(
    page,
    'data/profile.ts',
    'readProfile',
  );
  expect(profile.name).toBe('Sam');
  expect(profile.picture).toEqual({ kind: 'mark', id: 'moon' });
  await page.goto('user/');
  await expect(page.getByRole('heading', { name: 'Welcome to MiMynd' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Change your picture' }).click();
  await expect(page.getByLabel(/Your name/)).toHaveValue('Sam');
});

test('a name is optional', async ({ page }) => {
  await page.goto('user/');
  await page.getByRole('button', { name: 'Start practicing' }).click();
  await expect(page).toHaveURL(/\/MiMynd\/$/);
  const profile = await callSource<{ name: string }>(page, 'data/profile.ts', 'readProfile');
  expect(profile.name).toBe('');
});

test('the pictures sit in two tidy rows of three on a narrow screen and in one row on a wide one', async ({
  page,
}) => {
  const tops = async () =>
    page
      .locator('input[name=u-welcome-mark]')
      .evaluateAll((all) =>
        all.map((el) => Math.round((el.parentElement as HTMLElement).getBoundingClientRect().top)),
      );
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('user/');
  await expect(page.getByRole('heading', { name: 'Welcome to MiMynd' })).toBeVisible();
  const narrow = await tops();
  expect(narrow).toHaveLength(6);
  expect(new Set(narrow.slice(0, 3)).size).toBe(1);
  expect(new Set(narrow.slice(3)).size).toBe(1);
  expect(narrow[3]).toBeGreaterThan(narrow[0]!);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(async () => new Set(await tops()).size).toBe(1);
});

test('Google Drive: a save from another device comes in and the welcome says what arrived', async ({
  browser,
}) => {
  const first = await (await browser.newContext()).newPage();
  const cloud = await stubCloud(first);
  await serveSource(first);
  await first.goto('./');
  await addSessions(first, 3);
  await first.goto('user/?section=data');
  await first.getByRole('button', { name: 'Connect Google Drive' }).click();
  await expect(first.getByText('Everything is saved.')).toBeVisible();

  const second = await (await browser.newContext()).newPage();
  await stubCloud(second, { share: cloud });
  await serveSource(second);
  await second.goto('user/');
  await second.getByRole('button', { name: 'Open from Google Drive' }).click();
  await expect(second.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(second.getByText(/Your save from Google Drive is here/)).toBeVisible();
  await expect(second.locator('dl')).toContainText('3');
  await expect(second.getByRole('link', { name: "Go to today's plan" })).toBeVisible();
  await second.getByRole('button', { name: 'See my profile' }).click();
  await expect(second.getByRole('button', { name: 'Change your picture' })).toBeVisible();
  await openSection(second, 'Your data');
  await expect(second.getByText('Saving to Google Drive')).toBeVisible();
});

test('Google Drive with no save yet: the welcome says you are connected', async ({ page }) => {
  await stubCloud(page);
  await page.goto('user/');
  await page.getByRole('button', { name: 'Open from Google Drive' }).click();
  await expect(page.getByRole('heading', { name: 'You are connected' })).toBeVisible();
  await expect(page.getByText(/There is no save in Google Drive yet/)).toBeVisible();
});

test('Dropbox: the round trip finishes in the welcome', async ({ page }) => {
  await stubCloud(page);
  await page.goto('./');
  await page.addInitScript(...dropboxReturnScript({ pkceKey: 'mimynd:dropbox-pkce' }));
  await page.goto('user/?code=code-1&state=state-1');
  await expect(page.getByRole('heading', { name: 'You are connected' })).toBeVisible();
  await expect(page).toHaveURL(/\/user\/$/);
});

test('a save file brings everything in during the welcome', async ({ page }, info) => {
  await page.goto('./');
  await addSessions(page, 2);
  await page.goto('user/?section=data');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const file = info.outputPath('save.json');
  await (await download).saveAs(file);
  expect(JSON.parse(fs.readFileSync(file, 'utf8')).events).toHaveLength(2);
  await openSection(page, 'Account');
  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page).toHaveURL(/\/MiMynd\/$/);

  await page.goto('user/');
  await expect(page.getByRole('heading', { name: 'Welcome to MiMynd' })).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByText(/Your save file is in/)).toBeVisible();
  await expect(page.locator('dl')).toContainText('2');
});

test('a file that is not a save file changes nothing in the welcome', async ({ page }, info) => {
  await page.goto('user/');
  const bad = info.outputPath('bad.json');
  fs.writeFileSync(bad, JSON.stringify({ hello: 'world' }));
  await page.locator('input[type=file]').setInputFiles(bad);
  await expect(
    page.getByText('This is not a MiMynd save file, so nothing was changed.'),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome to MiMynd' })).toBeVisible();
});

test('the profile picture has a pen that opens the full picker', async ({ page }) => {
  await seedProfile(page);
  await page.goto('user/');
  const pen = page.getByRole('button', { name: 'Change your picture' });
  await expect(pen).toHaveCount(1);
  await expect(pen.locator('svg').last()).toBeVisible();
  await pen.click();
  await expect(page.getByRole('dialog', { name: 'Your picture' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Photo' })).toBeVisible();
});
