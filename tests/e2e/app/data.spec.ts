// The event log in a real browser. The source modules are served as plain JavaScript (types
// stripped) under the site's own address, so IndexedDB runs on the same origin as the app.

import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const SRC = path.resolve('src');

async function serveSource(page: Page) {
  await page.route('**/__src__/**', async (route) => {
    const rel = new URL(route.request().url()).pathname.split('/__src__/')[1] ?? '';
    const body = stripTypeScriptTypes(fs.readFileSync(path.join(SRC, rel), 'utf8'));
    await route.fulfill({ contentType: 'text/javascript', body });
  });
}

test.beforeEach(async ({ page }) => {
  await serveSource(page);
  await page.goto('./');
});

test('events are stored in order, survive a reload and share one device id', async ({ page }) => {
  const first = await page.evaluate(async () => {
    const log = await import(new URL('__src__/data/events.ts', document.baseURI).href);
    const a = await log.appendEvent('setting.changed', { k: 'pace', v: 'relaxed' });
    const b = await log.appendEvent('session.completed', { n: 1 });
    return {
      a,
      b,
      all: await log.listEvents(),
      dbs: (await indexedDB.databases()).map((d) => d.name),
    };
  });
  expect(first.dbs).toContain('mimynd-data');
  expect(first.all.map((e: { id: string }) => e.id)).toEqual([first.a.id, first.b.id]);
  expect(first.a.dev).toBe(first.b.dev);
  expect(first.a.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(first.b.p).toEqual({ n: 1 });

  await page.reload();
  const again = await page.evaluate(async () => {
    const log = await import(new URL('__src__/data/events.ts', document.baseURI).href);
    const c = await log.appendEvent('session.completed', { n: 2 });
    return { c, all: await log.listEvents() };
  });
  expect(again.all).toHaveLength(3);
  expect(again.c.dev).toBe(first.a.dev);
  expect(again.all[2].id > again.all[1].id).toBe(true);
});

test('listeners hear each stored event', async ({ page }) => {
  const heard = await page.evaluate(async () => {
    const log = await import(new URL('__src__/data/events.ts', document.baseURI).href);
    const seen: string[] = [];
    const stop = log.onAppend((e: { t: string }) => seen.push(e.t));
    await log.appendEvent('profile.updated', { name: 'Sam' });
    stop();
    await log.appendEvent('profile.updated', { name: 'Kim' });
    return seen;
  });
  expect(heard).toEqual(['profile.updated']);
});
