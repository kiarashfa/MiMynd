// Stroop lists: color words printed in ink. In the matching list each word is printed in its own
// color; in the mixed list never. The colors come from the Okabe-Ito set, which stays apart for
// the common forms of color blindness.

import { createRng } from './rng.ts';

export const STROOP_COLORS = ['red', 'blue', 'green', 'black'] as const;
export type StroopColor = (typeof STROOP_COLORS)[number];

/** Ink on the light Stroop card. */
export const STROOP_INK: Record<StroopColor, string> = {
  red: '#c4161c',
  blue: '#0067a3',
  green: '#007a5a',
  black: '#1a1a1a',
};

export interface StroopItem {
  word: StroopColor;
  ink: StroopColor;
}

export type StroopKind = 'matching' | 'mixed';

export function stroopList(kind: StroopKind, count: number, seed: string): StroopItem[] {
  const rng = createRng(`stroop:v1:${kind}:${seed}`);
  const items: StroopItem[] = [];
  for (let i = 0; i < count; i++) {
    const prevInk = items[i - 1]?.ink;
    const inks = STROOP_COLORS.filter((c) => c !== prevInk);
    const ink = rng.pick(inks);
    const word = kind === 'matching' ? ink : rng.pick(STROOP_COLORS.filter((c) => c !== ink));
    items.push({ word, ink });
  }
  return items;
}
