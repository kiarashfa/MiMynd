// The longer texts of the About page, one file for each language. They are HTML: paragraphs, links
// and sub headings. The page around them is src/pages/[...locale]/about/index.astro.

import type { Locale } from '../../i18n/config.ts';
import en from './en.ts';
import fa from './fa.ts';

export interface AboutText {
  wellness: { title: string; body: string };
  idea: { title: string; body: string };
  privacy: {
    title: string;
    /** The first column. Keep the button marked data-consent-open: it opens the cookie bar. */
    body: string;
    /** The second column. Keep id="cloud-save": other pages link to it. */
    cloud: string;
    /** `famous` adds what holds while photos of famous faces are offered. */
    pictures: (famous: boolean) => string;
    contact: string;
  };
  credits: { title: string; body: string; more: string };
}

const texts: { en: AboutText } & Partial<Record<Locale, AboutText>> = { en, fa };

export const aboutText = (locale: Locale): AboutText => texts[locale] ?? texts.en;
