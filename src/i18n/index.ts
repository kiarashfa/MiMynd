// Messages and formatting. Components never hold user-facing strings: they call t('key').
// A message is a string or a set of plural forms, with {name} placeholders filled from params.

import { defaultLocale, type Locale } from './config.ts';
import en from './en.ts';

export type MessageKey = keyof typeof en;
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
export type Message = string | PluralForms;
export type Params = Record<string, string | number>;

const catalogs: Record<Locale, Record<MessageKey, Message>> = { en };

export function createT<K extends string>(messages: Record<K, Message>, locale: string) {
  const plurals = new Intl.PluralRules(locale);
  const numbers = new Intl.NumberFormat(locale);
  return (key: K, params: Params = {}): string => {
    const message = messages[key];
    const text =
      typeof message === 'string'
        ? message
        : // A form for none is used when given; English plural rules never ask for it.
          ((Number(params['count'] ?? 0) === 0 ? message.zero : undefined) ??
          message[plurals.select(Number(params['count'] ?? 0))] ??
          message.other);
    return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
      const value = params[name];
      if (value === undefined) return whole;
      return typeof value === 'number' ? numbers.format(value) : value;
    });
  };
}

export function useT(locale: Locale = defaultLocale) {
  return createT(catalogs[locale], locale);
}

export function formatNumber(locale: string, value: number, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(locale, options).format(value);
}

export function formatDate(locale: string, date: Date, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale, options).format(date);
}
