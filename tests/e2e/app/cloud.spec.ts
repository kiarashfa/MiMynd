// Cloud save against a fake Google Drive and Dropbox (tests/e2e/cloud-stub.ts): connecting, the
// first save, a second device bringing everything in, background saving, a change made on
// another device, the Dropbox round trip and disconnecting.

import { expect, test, type Page } from '@playwright/test';
import { dropboxReturnScript, stubCloud, type CloudHandle } from '../cloud-stub.ts';
import { callSource, seedProfile, serveSource } from '../helpers/source.ts';

test.describe.configure({ timeout: 60_000 });

const FILE = 'mimynd-save.json';

async function addSessions(page: Page, n: number) {
  for (let i = 0; i < n; i++)
    await callSource(page, 'data/sessions.ts', 'recordSession', {
      m: 'standard',
      g: ['speed-math'],
    });
}

async function sessionCount(page: Page): Promise<number> {
  return (await callSource<{ sessions: unknown[] }>(page, 'data/sessions.ts', 'listActivity'))
    .sessions.length;
}

const savedEvents = (cloud: CloudHandle) =>
  (JSON.parse(cloud.files.get(FILE)?.text ?? '{"events":[]}') as { events: { t: string }[] })
    .events;

/** Opens one section of the You page (they show one at a time). */
async function openSection(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('link', { name: new RegExp(`^${name}`) })
    .click();
}

test('Google Drive: connecting saves everything and names the profile after the account', async ({
  page,
}) => {
  const cloud = await stubCloud(page);
  await serveSource(page);
  await page.goto('user/?section=data');
  await addSessions(page, 2);
  await page.reload();
  await page.getByRole('button', { name: 'Connect Google Drive' }).click();
  await expect(page.getByText('Saving to Google Drive as sam@example.com')).toBeVisible();
  await expect(page.getByText('Everything is saved.')).toBeVisible();
  expect(savedEvents(cloud).filter((e) => e.t === 'session.completed')).toHaveLength(2);
  const profile = await callSource<{ name: string }>(page, 'data/profile.ts', 'readProfile');
  expect(profile.name).toBe('Sam');
});

test('a second device brings everything in, and changes travel both ways', async ({ browser }) => {
  const first = await (await browser.newContext()).newPage();
  const cloud = await stubCloud(first);
  await serveSource(first);
  await first.goto('user/?section=data');
  await addSessions(first, 3);
  await first.reload();
  await first.getByRole('button', { name: 'Connect Google Drive' }).click();
  await expect(first.getByText('Everything is saved.')).toBeVisible();

  const second = await (await browser.newContext()).newPage();
  await stubCloud(second, { share: cloud });
  await serveSource(second);
  await second.goto('user/?section=data');
  await addSessions(second, 1);
  await second.reload();
  await second.getByRole('button', { name: 'Connect Google Drive' }).click();
  await expect(second.getByText(/entries came in from your cloud/)).toBeVisible();
  expect(await sessionCount(second)).toBe(4);
  expect(savedEvents(cloud).filter((e) => e.t === 'session.completed')).toHaveLength(4);

  // The first device catches up on its next save.
  await first.getByRole('button', { name: 'Save now' }).click();
  await expect(first.getByText('Saved. 1 entry came in from your cloud.')).toBeVisible();
  expect(await sessionCount(first)).toBe(4);
});

test('changes save in the background while connected', async ({ page }) => {
  const cloud = await stubCloud(page);
  await serveSource(page);
  await seedProfile(page);
  await page.goto('user/?section=data');
  await page.getByRole('button', { name: 'Connect Google Drive' }).click();
  await expect(page.getByText('Everything is saved.')).toBeVisible();
  const uploads = cloud.uploads.length;
  await openSection(page, 'Practice');
  await page.getByText('Relaxed', { exact: true }).click();
  await openSection(page, 'Your data');
  await expect(page.getByText('Changes are waiting to be saved.')).toBeVisible();
  await expect.poll(() => cloud.uploads.length, { timeout: 20_000 }).toBeGreaterThan(uploads);
  await expect(page.getByText('Everything is saved.')).toBeVisible();
  expect(cloud.uploads.at(-1)).toContain('"pace"');
});

test('Dropbox: the round trip finishes on the You page and saves', async ({ page }) => {
  const cloud = await stubCloud(page);
  await serveSource(page);
  await page.goto('./');
  await addSessions(page, 1);
  await page.addInitScript(...dropboxReturnScript({ pkceKey: 'mimynd:dropbox-pkce' }));
  await page.goto('user/?code=code-1&state=state-1');
  await expect(page.getByText('Saving to Dropbox')).toBeVisible();
  await expect(page.getByText('Everything is saved.')).toBeVisible();
  await expect(page).toHaveURL(/\/user\/$/);
  expect(cloud.tokenBodies.join('\n')).toContain(encodeURIComponent('/MiMynd/user/'));
  expect(savedEvents(cloud).filter((e) => e.t === 'session.completed')).toHaveLength(1);

  await page.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByText('Disconnected. The copy in your cloud stays there.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connect Dropbox' })).toBeVisible();
  expect(cloud.files.get(FILE)).toBeDefined();
});

test('nothing cloud-related loads before a visitor connects', async ({ page }) => {
  const cloud = await stubCloud(page);
  await serveSource(page);
  await seedProfile(page);
  await page.goto('user/?section=data');
  await expect(page.getByRole('button', { name: 'Connect Google Drive' })).toBeVisible();
  expect(cloud.calls).toEqual([]);
});

test('Sign out saves first, disconnects, and leaves a first visit with the cloud copy intact', async ({
  page,
}) => {
  const cloud = await stubCloud(page);
  await serveSource(page);
  await page.goto('./');
  await addSessions(page, 2);
  await page.goto('user/?section=data');
  await page.getByRole('button', { name: 'Connect Google Drive' }).click();
  await expect(page.getByText('Everything is saved.')).toBeVisible();
  await openSection(page, 'Account');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Sign out of this browser?' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/MiMynd\/$/);
  expect(await sessionCount(page)).toBe(0);
  expect(savedEvents(cloud).filter((e) => e.t === 'session.completed')).toHaveLength(2);
  await page.goto('user/');
  await expect(page.getByRole('heading', { name: 'Welcome to MiMynd' })).toBeVisible();

  // The save is still there to bring back.
  await page.getByRole('button', { name: 'Open from Google Drive' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  expect(await sessionCount(page)).toBe(2);
});

test('Sign out removes nothing when the last changes cannot be saved first', async ({ page }) => {
  const cloud = await stubCloud(page);
  await serveSource(page);
  await page.goto('./');
  await addSessions(page, 1);
  await page.goto('user/?section=data');
  await page.getByRole('button', { name: 'Connect Google Drive' }).click();
  await expect(page.getByText('Everything is saved.')).toBeVisible();
  await openSection(page, 'Practice');
  await page.getByText('Relaxed', { exact: true }).click();
  await openSection(page, 'Your data');
  await expect(page.getByText('Changes are waiting to be saved.')).toBeVisible();
  cloud.offline = true;
  await openSection(page, 'Account');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(
    page.getByText(/Could not save to Google Drive first, so nothing was removed/),
  ).toBeVisible();
  expect(await sessionCount(page)).toBe(1);
  await expect(page).toHaveURL(/\/user\/\?section=account$/);
});
