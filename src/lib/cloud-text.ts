// What went wrong with cloud save, in the language of the page. The shared cloud core names every
// problem with a code; the words are messages like all others.

import en from '../i18n/en.ts';
import type { MessageKey, Params } from '../i18n/index.ts';

export function cloudErrorText(
  t: (key: MessageKey, params?: Params) => string,
  error: unknown,
): string {
  const { code, params } = (error ?? {}) as { code?: unknown; params?: Params };
  const key = `cloud.error.${String(code)}`;
  return key in en ? t(key as MessageKey, params) : t('cloud.failed');
}
