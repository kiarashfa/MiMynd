// A seeded Fisher-Yates shuffle. Never shuffle with sort() and a random comparator: the order it
// gives depends on the browser's sort, and seeded results must be the same everywhere.

import type { Rng } from './rng.ts';

export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const bag = [...items];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [bag[i], bag[j]] = [bag[j] as T, bag[i] as T];
  }
  return bag;
}
