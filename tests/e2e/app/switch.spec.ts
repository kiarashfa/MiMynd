// Moving between the languages: the switch in the menu, the one offer to a browser set to Persian, the
// links search engines follow, the way back from Dropbox, the
// installed app that opens in the language chosen last, and the Persian app without a connection.

import { expect, test } from '@playwright/test';
import fa from '../../../src/i18n/fa.ts';
import { dropboxReturnScript, stubCloud } from '../cloud-stub.ts';
import { serveSource } from '../helpers/source.ts';

const say = (key: keyof typeof fa) => fa[key] as string;

test('every page names itself in all languages, and the app has a manifest in each', async ({
  page,
}) => {
  for (const path of ['', 'learn/faq/', 'games/read-aloud/'])
    for (const [prefix, manifest] of [
      ['', 'site'],
      ['fa/', 'fa'],
    ]) {
      await page.goto(`${prefix}${path}` || './');
      const links = await page
        .locator('link[rel="alternate"]')
        .evaluateAll((all) =>
          all.map((l) => [
            l.getAttribute('hreflang'),
            new URL((l as HTMLLinkElement).href).pathname,
          ]),
        );
      expect(links).toEqual([
        ['en', `/MiMynd/${path}`],
        ['fa', `/MiMynd/fa/${path}`],
        ['x-default', `/MiMynd/${path}`],
      ]);
      const href = await page.locator('link[rel="manifest"]').getAttribute('href');
      expect(href).toBe(`/MiMynd/${manifest}.webmanifest`);
    }
  // A page that search engines leave out has no such links.
  await page.goto('fa/404/');
  await expect(page.locator('link[rel="alternate"]')).toHaveCount(0);

  const [english, persian] = await Promise.all(
    ['site', 'fa'].map(async (m) => (await page.request.get(`${m}.webmanifest`)).json()),
  );
  expect(persian).toMatchObject({ name: 'ذهن من', lang: 'fa', dir: 'rtl', start_url: './fa/' });
  // The same app for the browser: English has no id, so its id is its start address.
  expect(english.id ?? '/MiMynd/').toBe(persian.id);
  expect(english.start_url).toBe('./');
  expect(persian.icons).toEqual(english.icons);
});

test('the menu leads to the same page in the other language, and the choice is remembered', async ({
  page,
}) => {
  const there = async (from: string, name: string, to: RegExp) => {
    await page.goto(from);
    await page.locator('[data-menu-button]').click();
    const link = page.locator('#me-menu').getByRole('link', { name, exact: true });
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await link.click();
    await expect(page).toHaveURL(to);
  };
  const chosen = () => page.evaluate(() => localStorage.getItem('mimynd:lang'));
  await there(
    'worksheets/?exercise=pattern',
    'فارسی',
    /\/MiMynd\/fa\/worksheets\/\?exercise=pattern$/,
  );
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(await chosen()).toBe('fa');
  await there('fa/learn/faq/', 'English', /\/MiMynd\/learn\/faq\/$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  expect(await chosen()).toBe('en');
});

test.describe('a browser set to Persian', () => {
  // A first visit: no cookie answer stored yet.
  test.use({ locale: 'fa-IR', storageState: { cookies: [], origins: [] } });
  const offer = '[data-offer]';
  const cookie = '[data-consent]';

  test('gets one offer in Persian, before the cookie bar, and may stay', async ({ page }) => {
    await page.goto('learn/');
    const bar = page.getByRole('complementary', { name: 'پیشنهاد زبان' });
    await expect(bar).toContainText('این سایت از زبان فارسی نیز پشتیبانی می‌کند.');
    await expect(page.locator(cookie)).toBeHidden();
    // Nothing moves by itself, and an unanswered offer is still there on the next page.
    await expect(page).toHaveURL(/\/MiMynd\/learn\/$/);
    await page.goto('./');
    await bar.getByRole('button', { name: 'نه، ممنون' }).click();
    await expect(bar).toHaveCount(0);
    await expect(page.locator(cookie)).toBeVisible();
    await expect(page.locator(cookie)).toContainText('Reject');
    await page.goto('practice/');
    await expect(page.locator(cookie)).toBeVisible();
    await expect(page.locator(offer)).toHaveCount(0);
  });

  test('goes to the same page in Persian, where the cookie bar is Persian too', async ({
    page,
  }) => {
    await page.goto('learn/faq/?x=1');
    await page.locator(offer).getByRole('link', { name: 'نسخه‌ی فارسی' }).click();
    await expect(page).toHaveURL(/\/MiMynd\/fa\/learn\/faq\/\?x=1$/);
    await expect(page.locator(cookie)).toContainText('می‌پذیرم');
    await expect(page.locator(offer)).toHaveCount(0);
    // Back on an English page by a link: chosen is chosen, no second offer.
    await page.goto('about/');
    await expect(page.locator(cookie)).toBeVisible();
    await expect(page.locator(offer)).toHaveCount(0);
  });

  test('has no offer in the way during an exercise', async ({ page }) => {
    await page.goto('games/speed-math/');
    await expect(page.locator(offer)).toBeVisible();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('[data-current]')).toBeVisible({ timeout: 6000 });
    await expect(page.locator(offer)).toBeHidden();
    await expect(page.locator(cookie)).toBeHidden();
  });

  test('an answered cookie question is not asked again after the offer', async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem('kfa-consent', JSON.stringify({ v: 1, analytics: 'denied' })),
    );
    await page.goto('./');
    await page.locator(offer).getByRole('button').click();
    await expect(page.locator(offer)).toHaveCount(0);
    await expect(page.locator(cookie)).toBeHidden();
  });

  test('the offer fits every width, with buttons large enough to tap', async ({ page }) => {
    await page.goto('./');
    for (const width of [320, 375, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const bar = (await page.locator(offer).boundingBox())!;
      expect(bar.width).toBe(width);
      expect(bar.y + bar.height).toBeCloseTo(800, 0);
      expect(bar.height).toBeLessThan(140);
      for (const b of await page.locator(`${offer} a, ${offer} button`).all())
        expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
});

test('a browser set to English or French gets no offer, only the cookie bar', async ({
  browser,
}) => {
  for (const locale of ['en-US', 'fr-FR']) {
    const context = await browser.newContext({
      locale,
      storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();
    await page.goto('./');
    await expect(page.locator('[data-consent]')).toBeVisible();
    await expect(page.locator('[data-offer]')).toHaveCount(0);
    await context.close();
  }
});

test('the cookie bar and its Privacy link speak the language of the page', async ({ page }) => {
  await page.goto('fa/');
  await expect(page.locator('[data-consent]')).not.toContainText(/Reject|Accept|Privacy/);
  await expect(page.locator('.consent-link')).toHaveAttribute('href', '/MiMynd/fa/about/#privacy');
  await page.goto('./');
  await expect(page.locator('.consent-link')).toHaveAttribute('href', '/MiMynd/about/#privacy');
});

test('Dropbox: whoever starts in Persian comes back in Persian', async ({ page }) => {
  const cloud = await stubCloud(page);
  await serveSource(page);
  let asked = '';
  await page.route(/dropbox\.com\/oauth2\/authorize/, (route) => {
    asked = route.request().url();
    return route.fulfill({ contentType: 'text/html', body: 'Dropbox' });
  });
  await page.goto('fa/user/');
  await page.getByRole('button', { name: /Dropbox/ }).click();
  await expect.poll(() => asked).toContain(encodeURIComponent('/MiMynd/user/'));
  // Dropbox sends everyone to the English page.
  await page.addInitScript(...dropboxReturnScript({ pkceKey: 'mimynd:dropbox-pkce' }));
  await page.goto('user/?code=code-1&state=state-1');
  await expect(page).toHaveURL(/\/MiMynd\/fa\/user\/$/);
  await expect(page.getByRole('heading', { name: say('user.welcome.empty.title') })).toBeVisible();
  expect(cloud.tokenBodies.join('\n')).toContain(encodeURIComponent('/MiMynd/user/'));
  // Only this once: the next answer belongs to whoever asks then.
  expect(await page.evaluate(() => localStorage.getItem('mimynd:dropbox-lang'))).toBeNull();
});

test('the installed app opens in the language chosen last, a browser tab never moves', async ({
  page,
}) => {
  const choose = (lang: string) =>
    page.evaluate((l) => localStorage.setItem('mimynd:lang', l), lang);
  await page.goto('./');
  await choose('fa');
  await page.goto('./');
  await expect(page).toHaveURL(/\/MiMynd\/$/);

  // An installed app on an iPhone says so here; other browsers answer a media query.
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  await page.goto('./');
  await expect(page).toHaveURL(/\/MiMynd\/fa\/$/);
  // Any other page stays where it is, and so does the start page when it is reached by a link.
  await page.goto('learn/');
  await expect(page).toHaveURL(/\/MiMynd\/learn\/$/);
  await page.locator('.topbar a').first().click();
  await expect(page).toHaveURL(/\/MiMynd\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  // And back: installed from a Persian page, English chosen later.
  await choose('en');
  await page.goto('fa/');
  await expect(page).toHaveURL(/\/MiMynd\/$/);
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('the Persian app opens without a connection, with its fonts and texts', async ({
    page,
    context,
  }) => {
    await page.goto('fa/');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      for (let i = 0; i < 100 && !navigator.serviceWorker.controller; i++)
        await new Promise((r) => setTimeout(r, 100));
    });
    await context.setOffline(true);
    for (const path of ['', 'practice/', 'progress/', 'learn/faq/', 'about/', 'worksheets/']) {
      await page.goto(`fa/${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(/[\u0600-\u06ff]/);
    }
    await page.goto('fa/games/read-aloud/');
    await page.getByRole('button', { name: say('read.start') }).click();
    await expect(page.locator('.passage .body')).toHaveText(/[\u0600-\u06ff]{3}/);
    expect(await page.evaluate(() => document.fonts.check('20px "Estedad Variable"', 'سلام'))).toBe(
      true,
    );
    // A missing Persian address still shows the Persian page.
    await page.goto('fa/nowhere/');
    await expect(page).toHaveURL(/\/fa\/404\/$/);
    await context.setOffline(false);
  });
});
