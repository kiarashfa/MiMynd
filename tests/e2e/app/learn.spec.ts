// The Learn articles and the About credits paragraph in the built site.

import { expect, test } from '@playwright/test';

test('Learn lists six articles, opens one, and is in the footer', async ({ page, isMobile }) => {
  await page.goto(isMobile ? 'learn/' : './');
  // A phone has no footer; Learn is in the menu there.
  if (!isMobile)
    await page
      .getByRole('navigation', { name: 'More' })
      .getByRole('link', { name: 'Learn' })
      .click();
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

test('About credits keep the TMDB notice beside its logo, and the donation links carry their marks', async ({
  page,
  isMobile,
}) => {
  await page.goto('about/');
  const credits = page.locator('section', { has: page.locator('#credits') });
  await expect(credits).toContainText('Xefy, eXir and Markey');
  await expect(credits.getByRole('link', { name: 'THIRD_PARTY.md' })).toBeVisible();
  const notice = credits.locator('.tmdb-row');
  await expect(notice).toContainText('not endorsed, certified, or otherwise approved by TMDB');
  await expect(notice.locator('img.tmdb-logo')).toBeVisible();
  // The logo sits beside the notice, not above it, where there is room for both.
  const logo = await notice.locator('img.tmdb-logo').boundingBox();
  const text = await notice.locator('p').boundingBox();
  if (!isMobile) {
    expect(logo && text && logo.x + logo.width <= text.x + 1).toBe(true);
    expect(logo && text && logo.y < text.y + text.height && text.y < logo.y + logo.height).toBe(
      true,
    );
  }

  const paypal = page.getByRole('link', { name: 'Donate with PayPal' });
  await expect(paypal).toHaveAttribute('href', /paypal\.com\/donate/);
  await expect(paypal.locator('svg')).toBeVisible();
  const coffee = page.getByRole('link', { name: 'Buy Me a Coffee' });
  await expect(coffee).toHaveAttribute('href', 'https://www.buymeacoffee.com/kiarashfa');
  await expect(coffee.locator('svg')).toBeVisible();
});

test('an index card and its list item on the article page share a view transition name', async ({
  page,
}) => {
  await page.goto('learn/');
  const names = await page
    .locator('main ul a')
    .evaluateAll((els) => els.map((e) => getComputedStyle(e).viewTransitionName));
  expect(names).toHaveLength(6);
  expect(new Set(names).size).toBe(6);
  await page.goto('learn/the-idea/');
  const items = await page
    .locator('nav[aria-label="Learn"] a[style]')
    .evaluateAll((els) => els.map((e) => getComputedStyle(e).viewTransitionName));
  expect(items).toEqual(names);
  const title = await page.locator('h1').evaluate((e) => getComputedStyle(e).viewTransitionName);
  expect(title).toBe('title-the-idea');
});
