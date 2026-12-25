// What a visitor reads who opens an English page with a browser set to another language: one offer, in
// that language. Loaded only for such a visitor (see lib/language-offer.ts).

import type { Locale } from './config.ts';

export interface Offer {
  text: string;
  go: string;
  stay: string;
  /** The name of the bar for screen readers. */
  label: string;
}

export const offers: Record<Exclude<Locale, 'en'>, Offer> = {
  fa: {
    text: 'این سایت از زبان فارسی نیز پشتیبانی می‌کند.',
    go: 'نسخه‌ی فارسی',
    stay: 'نه، ممنون',
    label: 'پیشنهاد زبان',
  },
};
