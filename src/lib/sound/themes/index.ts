// The themes a visitor can choose from. Each is loaded only when it is used.

import type { ThemeDefinition } from '../engine.ts';

export const THEME_IDS = [
  'soft-wood',
  'breath-flute',
  'felt-piano',
  'harp-strings',
  'handpan',
] as const;

export type ThemeId = (typeof THEME_IDS)[number];

const loaders: Record<ThemeId, () => Promise<{ theme: ThemeDefinition }>> = {
  'soft-wood': () => import('./soft-wood/index.ts'),
  'breath-flute': () => import('./breath-flute/index.ts'),
  'felt-piano': () => import('./felt-piano/index.ts'),
  'harp-strings': () => import('./harp-strings/index.ts'),
  handpan: () => import('./handpan/index.ts'),
};

export const loadTheme = async (id: ThemeId): Promise<ThemeDefinition> =>
  (await loaders[id]()).theme;
