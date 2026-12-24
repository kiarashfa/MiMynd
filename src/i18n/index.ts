// The language of the open page, for everything that runs in the browser. Components never hold
// user-facing strings: they call t('key'). English is part of the scripts; a page in another
// language brings its messages in a file of its own (see server.ts), so English pages never load
// them. Pages under src/pages use server.ts instead.

import { formatClock } from '../engine/math/scoring.ts';
import { defaultLocale, isLocale, localePath, type Locale } from './config.ts';
import { createT, type Translation } from './create.ts';
import { digits } from './digits.ts';
import en from './en.ts';

export type { Message, MessageKey, Params, PluralForms } from './create.ts';
export { createT } from './create.ts';
export { digits, latinDigits } from './digits.ts';

declare global {
  var mimyndMessages: Translation | undefined;
}

/** The language of the open page. */
export function pageLocale(): Locale {
  const lang = typeof document === 'undefined' ? '' : document.documentElement.lang;
  return isLocale(lang) ? lang : defaultLocale;
}

/** The language tag for Intl: numbers, dates and lists. It carries the digits setting. */
export function formatLocale(): string {
  const latin =
    typeof document !== 'undefined' && document.documentElement.dataset['digits'] === 'latin';
  return latin ? `${pageLocale()}-u-nu-latn` : pageLocale();
}

/** The address of `path` in the language of the page. */
export const pageHref = (path: string): string =>
  localePath(pageLocale(), path, import.meta.env.BASE_URL);

export function useT() {
  return createT({ ...en, ...globalThis.mimyndMessages }, formatLocale());
}

/** A number, or text with numbers in it, in the digits of the page. */
export const num = (value: string | number): string => digits(value, formatLocale());

/** A time as minutes and seconds, in the digits of the page. */
export const clock = (ms: number): string => num(formatClock(ms));
