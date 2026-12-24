// The texts exercises are made of, in the language of the page. English stands in where a language
// has none yet. The files are large, so each loads only when an exercise asks for it, and only in
// the language that is needed.

import type { Book, Passage } from '../engine/reading.ts';
import { pageLocale } from '../i18n/index.ts';
import type { Locale } from '../i18n/config.ts';

export interface Texts<T> {
  /** The language the texts are in: the one a result is stored under. */
  lang: Locale;
  texts: T;
}
type Loaders<T> = { en: () => Promise<T> } & Partial<Record<Locale, () => Promise<T>>>;

async function load<T>(loaders: Loaders<T>): Promise<Texts<T>> {
  const own = loaders[pageLocale()];
  return own
    ? { lang: pageLocale(), texts: await own() }
    : { lang: 'en', texts: await loaders.en() };
}

export interface PassageBank {
  books: Record<string, Book>;
  passages: Passage[];
}

/** Read Aloud. */
export const loadPassages = () => load<PassageBank>({ en: () => import('./passages/en.ts') });

/** Word List and the self-check. */
export const loadWords = () => load({ en: async () => (await import('./words/en.ts')).words });

/** Name and Face. */
export const loadNames = () => load({ en: async () => (await import('./names/en.ts')).names });
