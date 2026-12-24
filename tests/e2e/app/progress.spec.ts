// The Progress page and the streak on Home, with five weeks of history written into the log.

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { serveSource } from '../helpers/source.ts';

test.describe.configure({ timeout: 120_000 });

/** Writes `days` days of practice ending today: a session, a Speed Math run and a reading each day, and three self-checks. */
async function seedHistory(page: Page, days: number) {
  await page.evaluate(async (n) => {
    const log = await import(new URL('__src__/data/events.ts', document.baseURI).href);
    const dev = await log.getDeviceId();
    const events = [];
    for (let i = n - 1; i >= 0; i--) {
      const at = (minutes: number) => {
        const d = new Date();
        d.setDate(d.getDate() - i);
        d.setHours(9, minutes, 0, 0);
        return d;
      };
      const k = n - 1 - i;
      events.push(
        log.makeEvent(
          dev,
          'result.recorded',
          {
            g: 'speed-math',
            c: { f: 'sheet', n: 20, l: 1, s: `s${k}` },
            m: { ms: 60_000 - k * 400, ft: 1, w: 0, pz: 0 },
            im: 'touch',
            pace: 'standard',
            ok: true,
          },
          1,
          at(0),
        ),
        log.makeEvent(
          dev,
          'result.recorded',
          {
            g: 'read-aloud',
            c: { p: `p${k % 4}`, w: 110, len: 'medium' },
            m: { ms: 50_000, wpm: 120 + k },
            ok: true,
          },
          1,
          at(2),
        ),
        log.makeEvent(
          dev,
          'session.completed',
          { m: 'standard', g: ['speed-math', 'read-aloud'] },
          1,
          at(3),
        ),
      );
      if (k % 5 === 4 && k < 15) {
        events.push(
          log.makeEvent(
            dev,
            'selfcheck.recorded',
            { c: 60_000 - k * 500, sm: 20_000, sx: 32_000 - k * 200, r: 12 + (k > 8 ? 2 : 0) },
            1,
            at(5),
          ),
        );
      }
    }
    await log.putEvents(events);
  }, days);
}

test.beforeEach(async ({ page }) => {
  await serveSource(page);
  await page.goto('./');
});

test('an empty Progress page explains what each area still needs', async ({ page }) => {
  await page.goto('progress/');
  await expect(page.getByText(/Your profile appears once three areas/)).toBeVisible();
  await expect(page.getByText('3 more results').first()).toBeVisible();
  await expect(page.getByRole('img')).toHaveCount(0);
});

test('five weeks of history show the profile, the streak, bests, medals and badges', async ({
  page,
}) => {
  await seedHistory(page, 35);
  await page.goto('progress/');
  const radar = page.getByRole('img');
  await expect(radar).toBeVisible();
  await expect(radar).toHaveAttribute('aria-label', /Calculation \d+.*Reading \d+/);
  await expect(page.getByText(/\d+ weeks in a row/)).toBeVisible();
  await expect(page.getByText('4 steady weeks')).toBeVisible();
  await expect(page.getByText('10 sessions')).toBeVisible();
  await expect(page.getByText('First personal best')).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(4);
  await expect(
    page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem'),
  ).toHaveCount(10);

  await page.goto('./');
  await expect(page.getByText(/\d+ weeks in a row/)).toBeVisible();
});

for (const scheme of ['light', 'dark'] as const) {
  test(`Progress passes axe with history, ${scheme}`, async ({ page }) => {
    await seedHistory(page, 20);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('progress/');
    await expect(page.getByRole('img')).toBeVisible();
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      result.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`)),
    ).toEqual([]);
  });
}
