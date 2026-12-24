// Sound effects in the built site: every theme renders every moment, exercises sound at the right
// moments, mute holds, reading aloud is silent and the theme is chosen under You.

import { expect, test, type Page } from '@playwright/test';
import { serveSource } from '../helpers/source.ts';

test.beforeEach(async ({ page }) => {
  await serveSource(page);
  await page.addInitScript(() => {
    const heard: string[] = [];
    (window as unknown as { heard: string[] }).heard = heard;
    window.addEventListener('mimynd:sound', (e) => heard.push((e as CustomEvent<string>).detail));
  });
});

const heard = (page: Page) =>
  page.evaluate(() => (window as unknown as { heard: string[] }).heard.slice());

test('every theme plays every moment, audibly and without clipping', async ({ page }) => {
  await page.goto('practice/');
  test.skip(
    !(await page.evaluate(() => 'OfflineAudioContext' in window)),
    'this build of the browser comes without sound (WebKit for Windows)',
  );
  const results = await page.evaluate(async () => {
    const load = (path: string) => import(new URL(`__src__/${path}`, document.baseURI).href);
    const { buildTheme } = await load('lib/sound/engine.ts');
    const { MOMENTS } = await load('lib/sound/moments.ts');
    const { THEME_IDS, loadTheme } = await load('lib/sound/themes/index.ts');
    const out: { theme: string; moment: string; peak: number }[] = [];
    for (const id of THEME_IDS as string[]) {
      const cues = buildTheme(await loadTheme(id));
      for (const moment of MOMENTS as string[]) {
        const ctx = new OfflineAudioContext(2, 44100 * 6, 44100);
        cues[moment](ctx, ctx.destination, 0.02);
        const data = (await ctx.startRendering()).getChannelData(0);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v));
        out.push({ theme: id, moment, peak });
      }
    }
    return out;
  });
  expect(results).toHaveLength(50);
  for (const r of results) {
    expect(r.peak, `${r.theme} ${r.moment}`).toBeGreaterThan(0.01);
    expect(r.peak, `${r.theme} ${r.moment}`).toBeLessThan(1);
  }
});

test('a worksheet ticks, starts, answers right and wrong, and ends', async ({ page }) => {
  await page.goto('games/speed-math/');
  await page.getByText('10', { exact: true }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`${i + 1} of 10`, { exact: true })).toBeVisible({ timeout: 6000 });
    const el = page.locator('[data-current]');
    const [a, b, op] = await Promise.all(
      ['data-a', 'data-b', 'data-op'].map((k) => el.getAttribute(k)),
    );
    const answer = op === '+' ? Number(a) + Number(b) : Number(a) - Number(b);
    if (i === 0) {
      await page.keyboard.type(String((answer % 9) + 1).padStart(String(answer).length, '1'));
      await page.waitForTimeout(450);
    }
    await page.waitForTimeout(320);
    await page.keyboard.type(String(answer));
  }
  await expect(page.getByRole('heading', { level: 2, name: /Result/ })).toBeVisible();
  await expect.poll(async () => (await heard(page)).at(-1)).toBe('done');
  const all = await heard(page);
  expect(all.slice(0, 4)).toEqual(['tick', 'tick', 'tick', 'go']);
  expect(all).toContain('wrong');
  expect(all.filter((m) => m === 'right')).toHaveLength(9);
});

test('the mute button silences the exercise and stays off', async ({ page }) => {
  await page.goto('games/speed-math/');
  await page.getByRole('button', { name: 'Start' }).click();
  const mute = page.getByRole('button', { name: 'Mute sounds' });
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-current]')).toBeVisible({ timeout: 6000 });
  const before = (await heard(page)).length;
  await page.keyboard.type('1');
  await page.waitForTimeout(500);
  expect((await heard(page)).length).toBe(before);
  await page.reload();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('[data-current]')).toBeVisible({ timeout: 6000 });
  expect(await heard(page)).toEqual([]);
});

test('reading aloud is silent and has no mute button', async ({ page }) => {
  await page.goto('games/read-aloud/');
  await page.getByRole('button', { name: 'Show the passage' }).click();
  await expect(page.getByRole('button', { name: 'Done' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mute sounds' })).toHaveCount(0);
  expect(await heard(page)).toEqual([]);
});

test('You, Sound: choose a theme and hear it, or turn sounds off', async ({ page }) => {
  await page.goto('user/?section=sound');
  // A first visit starts with the welcome.
  await page.getByRole('button', { name: 'Start practicing' }).click();
  // Which goes on to Today.
  await expect(page).toHaveURL(/\/MiMynd\/$/);
  await page.goto('user/?section=sound');
  await page.getByRole('radio', { name: /Handpan/ }).check();
  await expect.poll(async () => heard(page)).toContain('handpan:done');
  await page.reload();
  await expect(page.getByRole('radio', { name: /Handpan/ })).toBeChecked();
  await page.getByRole('switch', { name: 'Sounds' }).uncheck();
  await expect(page.getByText('Turn sounds on to choose a theme.')).toBeVisible();
  await expect(page.getByRole('radio', { name: /Handpan/ })).toHaveCount(0);
});
