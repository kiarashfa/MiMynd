// The texts exercises are made of, in the language of the page. English stands in where a language
// has none yet. The files are large, so each loads only when an exercise asks for it, and only in
// the language that is needed.

import type { Person } from '../engine/famous.ts';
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
export const loadPassages = () =>
  load<PassageBank>({
    en: () => import('./passages/en.ts'),
    fa: () => import('./passages/fa.ts'),
  });

/** Word List and the self-check. */
export const loadWords = () =>
  load({
    en: async () => (await import('./words/en.ts')).words,
    fa: async () => (await import('./words/fa.ts')).words,
  });

/** Name and Face. */
export const loadNames = () =>
  load({
    en: async () => (await import('./names/en.ts')).names,
    fa: async () => (await import('./names/fa.ts')).names,
  });

/** What a language adds to the famous faces: names in its own letters, and actors of its own. */
export interface PeopleOf {
  /** The day the photos of its own actors were looked up. */
  fetched?: string;
  /** Names of the actors everyone gets, by their TMDB id. */
  names: Record<string, string>;
  people: Person[];
}
export const loadPeople = () =>
  load<PeopleOf>({
    en: async () => ({ names: {}, people: [] }),
    fa: async () => (await import('./people/fa.json')).default as PeopleOf,
  });

/** Picture titles by id; a picture that is not listed keeps the title from its own site. */
export const loadPictureTitles = () =>
  load<Record<string, string>>({
    en: async () => ({}),
    fa: async () => (await import('./pictures/fa.json')).default,
  });
