import { expect, test } from '@playwright/test';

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
  for (const name of info.caches) expect(name).toMatch(/^mimynd-/);

  await context.setOffline(true);
  await page.reload();
  await expect(page).toHaveTitle('MiMynd');
  await context.setOffline(false);
});
