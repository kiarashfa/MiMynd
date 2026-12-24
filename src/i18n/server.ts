// Messages for the pages, which are built once for every language. Only code that runs at build
// time may import this file: it holds all languages at once.

import { createHash } from 'node:crypto';
import { defaultLocale, locales, type Locale } from './config.ts';
import { createT, type Translation } from './create.ts';
import en from './en.ts';
import fa from './fa.ts';

const translations: Record<Exclude<Locale, 'en'>, Translation> = { fa };

export const translationOf = (locale: Locale): Translation =>
  locale === 'en' ? {} : translations[locale];

export const useT = (locale: Locale) => createT({ ...en, ...translationOf(locale) }, locale);

/** The script that brings a language to the browser; its name changes with its contents. */
export function messagesFile(locale: Locale): { name: string; body: string } | undefined {
  if (locale === defaultLocale) return undefined;
  const body = `globalThis.mimyndMessages=${JSON.stringify(translationOf(locale))};\n`;
  const hash = createHash('sha256').update(body).digest('hex').slice(0, 8);
  return { name: `${locale}.${hash}`, body };
}

export const messagesFiles = () => locales.flatMap((locale) => messagesFile(locale) ?? []);
