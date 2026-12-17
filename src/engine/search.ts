// Visual Search: find the one ring with its gap at the top among rings with the gap elsewhere,
// and tap it. Rings differ only in where the gap is (no color), so the eye has to search. Levels
// add rings; each round mixes a smaller and a larger board so the cost of a fuller board shows.

import { ladderSize } from './ladder.ts';
import { createRng } from './rng.ts';

export type Gap = 'up' | 'right' | 'down' | 'left';
export const TARGET: Gap = 'up';
export const DISTRACTORS: Gap[] = ['right', 'down', 'left'];

/** Board sizes per level (rings on the board). */
export const LEVEL_SIZES: Record<1 | 2 | 3, [number, number]> = {
  1: [6, 12],
  2: [12, 20],
  3: [20, 30],
};
export const LEVELS = [1, 2, 3] as const;
export type SearchLevel = (typeof LEVELS)[number];
export const TRIALS = 12;
export const QUICK_TRIALS = 8;
/** The board is a grid of cells; a ring sits in a cell with a little jitter. */
export const COLS = 5;
export const ROWS = 6;
export const GROW_AT = 0.9;
export const SHRINK_AT = 0.6;

export interface Ring {
  gap: Gap;
  /** Center in percent of the board. */
  x: number;
  y: number;
}

export interface SearchTrial {
  rings: Ring[];
  /** Index of the target ring. */
  target: number;
}

export function makeTrials(
  level: SearchLevel,
  seed: string,
  count: number = TRIALS,
): SearchTrial[] {
  const r = createRng(`search:v1:${level}:${seed}`);
  const [small, large] = LEVEL_SIZES[level];
  return Array.from({ length: count }, (_, t) => {
    const size = t % 2 ? large : small;
    const cells = Array.from({ length: COLS * ROWS }, (_, i) => i);
    for (let i = cells.length - 1; i > 0; i--) {
      const j = r.int(0, i);
      [cells[i], cells[j]] = [cells[j] as number, cells[i] as number];
    }
    const target = r.int(0, size - 1);
    const rings = cells.slice(0, size).map((cell, i) => {
      const col = cell % COLS;
      const row = Math.floor(cell / COLS);
      // Up to 3 percent off the cell center, so the board does not look like a grid.
      const jitter = () => (r.next() - 0.5) * 6;
      const at = (v: number) => Math.round(v * 10) / 10;
      return {
        gap: i === target ? TARGET : r.pick(DISTRACTORS),
        x: at(((col + 0.5) / COLS) * 100 + jitter()),
        y: at(((row + 0.5) / ROWS) * 100 + jitter()),
      };
    });
    return { rings, target };
  });
}

export interface SearchScore {
  /** Median time to find the target, ms. */
  medianMs: number;
  /** Trials where the first tap was right, 0 to 1. */
  firstTry: number;
  /** Wrong taps in all. */
  wrong: number;
}

export function scoreSearch(
  times: readonly number[],
  wrongPerTrial: readonly number[],
): SearchScore {
  const sorted = [...times].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const medianMs = sorted.length
    ? sorted.length % 2
      ? (sorted[mid] as number)
      : Math.round(((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2)
    : 0;
  const clean = wrongPerTrial.filter((w) => w === 0).length;
  return {
    medianMs,
    firstTry: wrongPerTrial.length ? clean / wrongPerTrial.length : 0,
    wrong: wrongPerTrial.reduce((s, w) => s + w, 0),
  };
}

/** The level to offer next, from past rounds (oldest first). */
export function suggestedLevel(runs: readonly { level: number; firstTry: number }[]): SearchLevel {
  return ladderSize(
    LEVELS,
    runs.map((r) => ({ size: r.level, score: r.firstTry })),
    GROW_AT,
    SHRINK_AT,
  );
}
