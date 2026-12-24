// Messages and how they are filled in. A message is a string or a set of plural forms, with {name}
// placeholders filled from params.

import en from './en.ts';
import { digits, latinDigits } from './digits.ts';

export type MessageKey = keyof typeof en;
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
export type Message = string | PluralForms;
export type Params = Record<string, string | number>;
/** The messages of a language other than English. What is missing shows in English. */
export type Translation = Partial<Record<MessageKey, Message>>;

/** A plain number written as text: "12", "1:05". */
const NUMBER = /^\d+(?:[.:]\d+)*$/;

export function createT<K extends string>(messages: Record<K, Message>, locale: string) {
  const plurals = new Intl.PluralRules(locale);
  const numbers = new Intl.NumberFormat(locale);
  // With Latin digits, those written in the message itself change too.
  const latin = locale.includes('-nu-latn');
  return (key: K, params: Params = {}): string => {
    const message = messages[key];
    const text =
      typeof message === 'string'
        ? message
        : // A form for none is used when given; English plural rules never ask for it.
          ((Number(params['count'] ?? 0) === 0 ? message.zero : undefined) ??
          message[plurals.select(Number(params['count'] ?? 0))] ??
          message.other);
    return (latin ? latinDigits(text) : text).replace(/\{(\w+)\}/g, (whole, name: string) => {
      const value = params[name];
      if (value === undefined) return whole;
      if (typeof value === 'number') return numbers.format(value);
      return NUMBER.test(value) ? digits(value, locale) : value;
    });
  };
}
