// The one offer to change the language: only on an English page, only for a browser set to another
// language of the app, and only until it is answered. It stands where the cookie bar stands, which
// comes after it, so the cookie question is asked in the language the visitor wants.

import { defaultLocale, dirOf, type Locale } from '../i18n/config.ts';
import { pageLocale } from '../i18n/index.ts';
import { browserLanguage, chosenLanguage, chooseLanguage, samePageIn } from './language.ts';
import { ICONS } from './icons.ts';

/** Ends when the visitor stays with this page; at once when there is nothing to offer. */
export async function offerLanguage(): Promise<void> {
  if (pageLocale() !== defaultLocale || chosenLanguage()) return;
  const locale = browserLanguage();
  if (!locale) return;
  try {
    await ask(locale);
  } catch {
    // The offer could not load: the page goes on without it.
  }
}

async function ask(locale: Locale): Promise<void> {
  const offer = (await import('../i18n/offers.ts')).offers[locale as Exclude<Locale, 'en'>];
  const bar = document.createElement('aside');
  bar.className = 'offer focus-hide';
  bar.lang = locale;
  bar.dir = dirOf(locale);
  bar.setAttribute('aria-label', offer.label);
  bar.dataset['offer'] = '';

  const text = document.createElement('p');
  const words = document.createElement('span');
  words.textContent = offer.text;
  text.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS.globe}</svg>`;
  text.append(words);

  const go = document.createElement('a');
  go.className = 'btn-primary';
  go.href = samePageIn(locale);
  go.textContent = offer.go;
  go.addEventListener('click', () => {
    chooseLanguage(locale);
    go.href = samePageIn(locale);
  });
  const stay = document.createElement('button');
  stay.type = 'button';
  stay.className = 'btn-secondary';
  stay.textContent = offer.stay;

  const answers = document.createElement('div');
  answers.append(go, stay);
  bar.append(text, answers);
  document.body.append(bar);
  return new Promise((resolve) => {
    stay.addEventListener('click', () => {
      chooseLanguage(defaultLocale);
      bar.remove();
      resolve();
    });
  });
}
