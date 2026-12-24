// Page-wide preferences applied to <html>: theme, contrast, motion, text size and whether personal
// bests show, plus the display name for greetings. They are mirrored in localStorage so the inline script in the base layout
// can apply them before the first paint; the event log stays the source of truth.

import type { Picture } from '../data/profile.ts';
import type { Settings } from '../data/settings.ts';

export const PREFS_KEY = 'mimynd:prefs';
export const TEXT_SCALES = ['100%', '112.5%', '125%', '150%'];

export interface Prefs {
  theme: Settings['theme'];
  contrast: Settings['contrast'];
  motion: Settings['motion'];
  textSize: number;
  bests: Settings['bests'];
  digits: Settings['digits'];
  name: string;
  picture: Picture;
}

export function applyPrefs(p: Partial<Prefs>) {
  const root = document.documentElement;
  if (p.theme && p.theme !== 'auto') root.dataset['theme'] = p.theme;
  else delete root.dataset['theme'];
  if (p.contrast === 'more') root.dataset['contrast'] = 'more';
  else delete root.dataset['contrast'];
  if (p.motion === 'reduce') root.dataset['motion'] = 'reduce';
  else delete root.dataset['motion'];
  root.style.fontSize = TEXT_SCALES[p.textSize ?? 0] ?? '';
  if (p.bests === 'hide') root.dataset['bests'] = 'hide';
  else delete root.dataset['bests'];
  if (p.digits === 'latin') root.dataset['digits'] = 'latin';
  else delete root.dataset['digits'];
}

export function readPrefs(): Partial<Prefs> {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>;
  } catch {
    return {};
  }
}

export function storePrefs(p: Partial<Prefs>) {
  const next = { ...readPrefs(), ...p };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // Without storage the preferences still apply to this page.
  }
  applyPrefs(next);
  (window as Window & { __paintAvatars?: () => void }).__paintAvatars?.();
}

export function prefsFrom(s: Settings, name: string, picture: Picture): Prefs {
  return {
    theme: s.theme,
    contrast: s.contrast,
    motion: s.motion,
    textSize: s.textSize,
    bests: s.bests,
    digits: s.digits,
    name,
    picture,
  };
}
