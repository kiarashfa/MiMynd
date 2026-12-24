// The profile picture: a photo cut to a circle, a monogram, a mark, and removing it. The picture
// shows in the sidebar, survives a reload and travels in the saved copy without old photos.

import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { callSource, seedProfile, serveSource } from '../helpers/source.ts';

test.describe.configure({ timeout: 120_000 });

const PHOTO = path.resolve('public/icon-512.png');

test.beforeEach(async ({ page }) => {
  await serveSource(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await seedProfile(page);
  await page.goto('user/');
});

async function openPicker(page: Page) {
  await page.getByRole('button', { name: 'Change your picture' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Your picture' })).toBeVisible();
}

async function uploadPhoto(page: Page) {
  await openPicker(page);
  await page.getByRole('tab', { name: 'Photo' }).click();
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles(PHOTO);
  const slider = page.getByRole('slider', { name: /Picture position/ });
  await expect(slider).toBeVisible();
  await slider.focus();
  await page.keyboard.press('+');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText(/^\d+ KB$/)).toBeVisible();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('a photo is cut to a small circle, shows in the sidebar and survives a reload', async ({
  page,
}) => {
  await uploadPhoto(page);
  const sidebarPhoto = page.locator('[data-menu-button] [data-avatar] img');
  await expect(sidebarPhoto).toHaveAttribute('src', /^data:image\/(webp|jpeg);base64,/);
  const profile = await callSource<{ picture: { kind: string; data: string } }>(
    page,
    'data/profile.ts',
    'readProfile',
  );
  expect(profile.picture.kind).toBe('photo');
  expect(profile.picture.data.length).toBeLessThan(200_000);

  await page.goto('practice/');
  await expect(page.locator('[data-menu-button] [data-avatar] img')).toBeVisible();
});

test('a new photo removes the old one for good, also from the saved copy', async ({
  page,
}, info) => {
  await uploadPhoto(page);
  await uploadPhoto(page);
  const events = await callSource<{ t: string; p: { picture?: { kind: string } } }[]>(
    page,
    'data/events.ts',
    'listEvents',
  );
  expect(events.filter((e) => e.p.picture?.kind === 'photo')).toHaveLength(1);
  // The first photo replaced none; the second removed the first.
  expect(events.filter((e) => e.t === 'event.deleted')).toHaveLength(1);

  await page.goto('user/?section=data');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const file = info.outputPath('save.json');
  await (await download).saveAs(file);
  const saved = JSON.parse(fs.readFileSync(file, 'utf8')) as {
    events: { p: { picture?: { kind: string } } }[];
  };
  expect(saved.events.filter((e) => e.p.picture?.kind === 'photo')).toHaveLength(1);
});

test('letters and marks work too, and Remove picture goes back to the sprout', async ({ page }) => {
  // The name is part of the picker: it sets the letters until they are typed by hand.
  await openPicker(page);
  await page.getByLabel(/Your name/).fill('Sara Moradi');
  await page.getByRole('tab', { name: 'Letters' }).click();
  await expect(page.getByLabel('Letters')).toHaveValue('SM');
  await page.getByRole('radio', { name: 'Sand' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('[data-menu-button] [data-avatar]')).toHaveAttribute(
    'data-mono',
    'memory',
  );
  await expect(page.locator('[data-menu-button] [data-avatar]')).toHaveText('SM');
  await expect(page.locator('[data-menu-button] [data-profile-name]')).toHaveText('Sara Moradi');

  await openPicker(page);
  await page.getByRole('tab', { name: 'Mark' }).click();
  await page.getByRole('radio', { name: 'Moon' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('[data-menu-button] [data-avatar]')).toHaveAttribute(
    'data-kind',
    'mark',
  );

  await openPicker(page);
  await page.getByRole('button', { name: 'Remove picture' }).click();
  const profile = await callSource<{ picture: unknown }>(page, 'data/profile.ts', 'readProfile');
  expect(profile.picture).toEqual({ kind: 'mark', id: 'sprout' });
});

for (const scheme of ['light', 'dark'] as const) {
  test(`the picture dialog passes axe, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.reload();
    await openPicker(page);
    for (const tab of ['Photo', 'Letters', 'Mark']) {
      await page.getByRole('tab', { name: tab }).click();
      const result = await new AxeBuilder({ page })
        .include('dialog')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        result.violations.flatMap((v) =>
          v.nodes.map((n) => `${tab} ${v.id}: ${n.target.join(' ')}`),
        ),
      ).toEqual([]);
    }
  });
}
