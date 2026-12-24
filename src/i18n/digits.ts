// Digits. Every number a visitor sees goes through `digits` or an Intl formatter, and every number
// they type goes through `latinDigits`, so a language can have digits of its own.

const known = new Map<string, string[]>();

function digitsOf(locale: string): string[] {
  let own = known.get(locale);
  if (!own) {
    const format = new Intl.NumberFormat(locale);
    own = Array.from({ length: 10 }, (_, n) => format.format(n));
    known.set(locale, own);
  }
  return own;
}

/** `value` with the digits of `locale`. Nothing else changes: no grouping, no rounding. */
export function digits(value: string | number, locale: string): string {
  const own = digitsOf(locale);
  const text = String(value);
  return own[0] === '0' ? text : text.replace(/\d/g, (d) => own[Number(d)] as string);
}

/** Typed text with Persian and Arabic digits turned into 0 to 9. */
export const latinDigits = (text: string): string =>
  text.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) & 0xf));
