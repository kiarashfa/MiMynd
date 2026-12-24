// Languages. English is served without a prefix (/about/), every other language with one (/fa/about/).

export const locales = ['en', 'fa'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

/** Each language in its own words. */
export const LANGUAGE_NAMES: Record<Locale, string> = { en: 'English', fa: 'فارسی' };

const RTL = new Set(['ar', 'fa', 'he', 'ur']);

export function dirOf(locale: string): 'ltr' | 'rtl' {
  return RTL.has(locale.split('-')[0]!.toLowerCase()) ? 'rtl' : 'ltr';
}

export const isLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value);

/** The address of `path` (no leading slash, e.g. 'about/') in `locale`, under the site base. */
export function localePath(locale: string, path: string, base: string): string {
  const prefix = locale === defaultLocale ? '' : `${locale}/`;
  return `${base.replace(/\/?$/, '/')}${prefix}${path.replace(/^\//, '')}`;
}

/** The `getStaticPaths` of a page under src/pages/[...locale]/: the page once in every language. */
export const localePaths = () =>
  locales.map((locale) => ({
    params: { locale: locale === defaultLocale ? undefined : locale },
    props: { locale },
  }));
