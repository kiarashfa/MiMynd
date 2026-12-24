// The language of a result. Exercises made of words (Read Aloud, Word List, Name and Face, the
// self-check) are compared only within one language: Persian and English words a minute say nothing
// about each other. English is left out of the log, so results from before there was a second
// language are English.

import { defaultLocale, type Locale } from '../i18n/config.ts';

export interface InLanguage {
  lg?: Locale;
}

/** What a result in `lang` stores. */
export const langTag = (lang: Locale): InLanguage => (lang === defaultLocale ? {} : { lg: lang });

export const langOf = (x: InLanguage): Locale => x.lg ?? defaultLocale;

/** The end of a series key: nothing for English, `:fa` for Persian. */
export const langKey = (x: InLanguage): string =>
  langOf(x) === defaultLocale ? '' : `:${langOf(x)}`;
