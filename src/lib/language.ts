// The language a visitor chose, and the way to the same page in another one. The choice belongs to
// this device: it is not a setting that travels with the save. Pages never change language by
// themselves; only the installed app opens in the language that was chosen (public/boot.js).

import { defaultLocale, isLocale, localePath, type Locale } from '../i18n/config.ts';
import { pageLocale } from '../i18n/index.ts';

const CHOSEN = 'mimynd:lang';
const RETURN = 'mimynd:dropbox-lang';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Without storage the language is the one of the address.
  }
}

export function chosenLanguage(): Locale | undefined {
  const value = read(CHOSEN);
  return value && isLocale(value) ? value : undefined;
}
export const chooseLanguage = (locale: Locale): void => write(CHOSEN, locale);

/** The address of the open page in `locale`, with whatever follows the ? and the #. */
export function samePageIn(locale: Locale, from: URL = new URL(location.href)): string {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  let path = from.pathname.startsWith(base) ? from.pathname.slice(base.length) : '';
  const first = path.split('/')[0] ?? '';
  if (first !== defaultLocale && isLocale(first)) path = path.slice(first.length + 1);
  return localePath(locale, path, base) + from.search + from.hash;
}

/** The first language of this browser, other than the one of the page, that the app speaks. */
export function browserLanguage(
  wanted: readonly string[] = navigator.languages,
): Locale | undefined {
  const known = wanted.map((tag) => tag.split('-')[0]!.toLowerCase());
  return known.find((tag): tag is Locale => isLocale(tag) && tag !== defaultLocale);
}

/** Dropbox answers only to the English You page: boot.js sends the visitor on to this language. */
export const returnInThisLanguage = (): void =>
  write(RETURN, pageLocale() === defaultLocale ? null : pageLocale());
