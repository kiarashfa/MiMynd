// Serves the app's source modules as plain JavaScript under the site's own address, so a spec can
// read and write the same IndexedDB the app uses.

import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import type { Page } from '@playwright/test';

const SRC = path.resolve('src');

export async function serveSource(page: Page) {
  await page.route('**/__src__/**', async (route) => {
    const rel = new URL(route.request().url()).pathname.split('/__src__/')[1] ?? '';
    const body = stripTypeScriptTypes(fs.readFileSync(path.join(SRC, rel), 'utf8'));
    await route.fulfill({ contentType: 'text/javascript', body });
  });
}

/** Imports a source module (path under src/) in the page and calls one of its exports. */
export function callSource<T>(
  page: Page,
  module: string,
  fn: string,
  ...args: unknown[]
): Promise<T> {
  return page.evaluate(
    async ([m, f, a]) => {
      const mod = await import(new URL(`__src__/${m}`, document.baseURI).href);
      return mod[f as string](...(a as unknown[]));
    },
    [module, fn, args] as const,
  );
}

/** Gives the browser a profile, so the You page opens as the profile and not as the welcome. */
export async function seedProfile(page: Page) {
  await page.goto('./');
  await callSource(page, 'data/profile.ts', 'savePicture', { kind: 'mark', id: 'sprout' });
}
