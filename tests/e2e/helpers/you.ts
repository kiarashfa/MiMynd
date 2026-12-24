// The You page in the specs, on a computer and on a phone.

import type { Page } from '@playwright/test';

/** Opens one section. A computer keeps the list beside it; a phone shows the list or a section. */
export async function openSection(page: Page, name: string) {
  const link = page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('link', { name: new RegExp(`^${name}`) });
  const back = page.locator('.you-back');
  await link.or(back).first().waitFor();
  if (!(await link.isVisible())) await back.click();
  await link.click();
}
