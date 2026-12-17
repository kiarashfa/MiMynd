// The Learn articles and the About credits paragraph in the built site.

import { expect, test } from '@playwright/test';

test('Learn lists six articles, opens one, and is in the footer', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('navigation', { name: 'More' }).getByRole('link', { name: 'Learn' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Learn' })).toBeVisible();
  const links = page.locator('main ul a');
  await expect(links).toHaveCount(6);
  await page.getByRole('link', { name: /Where the idea comes from/ }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Where the idea comes from' }),
  ).toBeVisible();
  await expect(page.getByText(/not affiliated with or endorsed by him/)).toBeVisible();
  await expect(page).toHaveTitle('Where the idea comes from · MiMynd');
  await page.getByRole('link', { name: 'All articles' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Learn' })).toBeVisible();
});

test('About keeps credits to one short paragraph with the TMDB notice', async ({ page }) => {
  await page.goto('about/');
  const credits = page.locator('#credits + p');
  await expect(credits).toContainText('Xefy, eXir and Markey');
  await expect(credits).toContainText('not endorsed, certified, or otherwise approved by TMDB');
  await expect(credits.getByRole('link', { name: 'THIRD_PARTY.md' })).toBeVisible();
  await expect(credits.locator('img.tmdb-logo')).toBeVisible();
  await expect(page.locator('#credits ~ *')).toHaveCount(1);
});
