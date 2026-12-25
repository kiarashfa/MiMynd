// The avatar menu in the top bar: a popover on wider screens, a bottom sheet on a phone. It holds
// the way to the other language, the quick display settings (theme, text size, high contrast) and
// links to the You page.
// A change is saved like any setting (an event, so it travels with the save) and applied at once.

import type { Settings } from '../data/settings.ts';
import { isLocale } from '../i18n/config.ts';
import { chooseLanguage, samePageIn } from './language.ts';
import { readPrefs, storePrefs } from './prefs.ts';

/** Fired on window when a display setting changes from the menu, so an open You page can follow. */
export const PREFS_EVENT = 'mimynd:prefs';

async function save<K extends keyof Settings>(k: K, v: Settings[K]) {
  storePrefs({ [k]: v } as Partial<Record<K, Settings[K]>>);
  const { saveSetting } = await import('../data/settings.ts');
  await saveSetting(k, v);
  dispatchEvent(new CustomEvent(PREFS_EVENT));
}

export function initMenu(): void {
  const button = document.querySelector<HTMLButtonElement>('[data-menu-button]');
  const menu = document.querySelector<HTMLElement>('[data-menu]');
  const scrim = document.querySelector<HTMLElement>('[data-menu-scrim]');
  if (!button || !menu || !scrim) return;
  const contrast = menu.querySelector<HTMLButtonElement>('[data-menu-contrast]');

  function sync() {
    const p = readPrefs();
    for (const input of menu!.querySelectorAll<HTMLInputElement>('input[name=menu-theme]'))
      input.checked = input.value === (p.theme ?? 'auto');
    for (const input of menu!.querySelectorAll<HTMLInputElement>('input[name=menu-text]'))
      input.checked = Number(input.value) === (p.textSize ?? 0);
    contrast?.setAttribute('aria-checked', String(p.contrast === 'more'));
  }

  function open() {
    sync();
    menu!.hidden = false;
    scrim!.hidden = false;
    button!.setAttribute('aria-expanded', 'true');
    menu!.querySelector<HTMLInputElement>('input:checked')?.focus();
  }

  function close(focus = true) {
    if (menu!.hidden) return;
    menu!.hidden = true;
    scrim!.hidden = true;
    button!.setAttribute('aria-expanded', 'false');
    if (focus) button!.focus();
  }

  button.addEventListener('click', () => (menu.hidden ? open() : close()));
  scrim.addEventListener('click', () => close(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  document.addEventListener('focusin', (e) => {
    const target = e.target as Node;
    if (!menu.hidden && !menu.contains(target) && !button.contains(target)) close(false);
  });

  menu.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    if (input.name === 'menu-theme') void save('theme', input.value as Settings['theme']);
    if (input.name === 'menu-text') void save('textSize', Number(input.value));
  });
  contrast?.addEventListener('click', () => {
    const on = contrast.getAttribute('aria-checked') !== 'true';
    contrast.setAttribute('aria-checked', String(on));
    void save('contrast', on ? 'more' : 'normal');
  });
  // The same page in the other language, with whatever stands behind the ? and the # by now.
  for (const link of menu.querySelectorAll<HTMLAnchorElement>('[data-language]'))
    link.addEventListener('click', () => {
      const locale = link.dataset['language'] ?? '';
      if (!isLocale(locale)) return;
      chooseLanguage(locale);
      link.href = samePageIn(locale);
    });
  // On an iPhone installing opens a hint under its row, the last one of the menu: bring it into view.
  menu.addEventListener('click', (e) => {
    if ((e.target as Element).closest('[data-install]'))
      setTimeout(() =>
        menu
          .querySelector('[data-install-hint]:not([hidden])')
          ?.scrollIntoView({ block: 'nearest' }),
      );
  });
  addEventListener(PREFS_EVENT, sync);
}
