// Settings are events too, so they travel with the save file: the latest value of each key wins.
// The ones that shape every page (theme, contrast, motion, text size, name) are also mirrored in
// localStorage, so a page can apply them before it paints (see src/lib/prefs.ts).

import { THEME_IDS, type ThemeId } from '../lib/sound/themes/index.ts';
import { appendEvent, listEvents } from './events.ts';

export interface Settings {
  /** Read Aloud text size step, 0 to 3. */
  readSize: number;
  pace: 'standard' | 'relaxed';
  /** App text size step: 0 = 100 %, 1 = 112.5 %, 2 = 125 %, 3 = 150 %. */
  textSize: number;
  theme: 'auto' | 'light' | 'dark';
  contrast: 'normal' | 'more';
  motion: 'auto' | 'reduce';
  /** How Speed Math answers are mostly entered. */
  input: 'auto' | 'touch' | 'keyboard';
  /** First day of the week: 'auto' follows the language, or 0 (Sunday), 1 (Monday), 6 (Saturday). */
  weekStart: 'auto' | '0' | '1' | '6';
  /** Whether exercise cards and start screens show personal bests (Progress always keeps them). */
  bests: 'show' | 'hide';
  /** Whether exercise start screens offer a Customize row. */
  advanced: 'off' | 'on';
  /** Sound effects in exercises, and which theme. */
  sound: 'on' | 'off';
  soundTheme: ThemeId;
  /** Digits: those of the language, or 0 to 9. Only for languages with digits of their own. */
  digits: 'own' | 'latin';
}

export const DEFAULTS: Settings = {
  readSize: 1,
  pace: 'standard',
  textSize: 0,
  theme: 'auto',
  contrast: 'normal',
  motion: 'auto',
  input: 'auto',
  weekStart: 'auto',
  bests: 'show',
  advanced: 'off',
  sound: 'on',
  soundTheme: 'soft-wood',
  digits: 'own',
};

/** Allowed values; a stored value outside them is ignored. */
export const CHOICES: { [K in keyof Settings]?: readonly Settings[K][] } = {
  pace: ['standard', 'relaxed'],
  theme: ['auto', 'light', 'dark'],
  contrast: ['normal', 'more'],
  motion: ['auto', 'reduce'],
  input: ['auto', 'touch', 'keyboard'],
  weekStart: ['auto', '0', '1', '6'],
  bests: ['show', 'hide'],
  advanced: ['off', 'on'],
  sound: ['on', 'off'],
  soundTheme: THEME_IDS,
  digits: ['own', 'latin'],
};

const RANGES: { [K in keyof Settings]?: [number, number] } = { readSize: [0, 3], textSize: [0, 3] };

interface SettingPayload {
  k: keyof Settings;
  v: unknown;
}

export function isValid<K extends keyof Settings>(k: K, v: unknown): v is Settings[K] {
  if (!(k in DEFAULTS)) return false;
  const choices = CHOICES[k] as readonly unknown[] | undefined;
  if (choices) return choices.includes(v);
  const range = RANGES[k];
  return (
    typeof v === 'number' && Number.isInteger(v) && (!range || (v >= range[0] && v <= range[1]))
  );
}

export async function readSettings(): Promise<Settings> {
  const settings: Settings = { ...DEFAULTS };
  const changes = (await listEvents())
    .filter((e) => e.t === 'setting.changed')
    .sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
  for (const e of changes) {
    const { k, v } = e.p as SettingPayload;
    if (isValid(k, v)) (settings as unknown as Record<string, unknown>)[k] = v;
  }
  return settings;
}

export function saveSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  return appendEvent('setting.changed', { k, v } satisfies SettingPayload);
}
