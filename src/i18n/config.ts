// Languages. English is served without a prefix (/about/), every other language with one (/xx/about/).

export const locales = ['en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

const RTL = new Set(['ar', 'fa', 'he', 'ur']);

export function dirOf(locale: string): 'ltr' | 'rtl' {
  return RTL.has(locale.split('-')[0]!.toLowerCase()) ? 'rtl' : 'ltr';
}

/** The address of `path` (no leading slash, e.g. 'about/') in `locale`, under the site base. */
export function localePath(locale: string, path: string, base: string): string {
  const prefix = locale === defaultLocale ? '' : `${locale}/`;
  return `${base.replace(/\/?$/, '/')}${prefix}${path.replace(/^\//, '')}`;
}
