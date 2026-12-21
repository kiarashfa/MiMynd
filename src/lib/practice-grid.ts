// How many columns a grid of equal tiles uses at each width, for any number of tiles. The Practice
// grid and the Learn index share this rule; each passes the tile sizes it wants.
//
// Tiles are equal and never stretch across columns. At a given width, M columns fit with tiles of
// at least `min`. A column count is acceptable when the last row is full or at least half full.
// Preference: M, then M - 1 (bigger tiles), then M + 1 and up while tiles stay at least `soft`,
// then fewer columns down to 2. Only if none is acceptable does the grid use M anyway.
//
// The tile list is known when the site is built, so the page computes one column count per width
// band here and hands them to CSS container queries: no script runs for the layout.
// Widths are in rem, so a larger text size gives fewer, wider columns.

export interface TileSizes {
  /** The smallest tile a column count is first tried with, in rem. */
  min: number;
  /** The smallest tile any column count may end up with, in rem. */
  soft: number;
}

/** Practice: 240 px preferred, 200 px at the least (at the default text size). */
export const PRACTICE_TILES: TileSizes = { min: 15, soft: 12.5 };
/** Learn: larger tiles, each one carries a sentence. */
export const LEARN_TILES: TileSizes = { min: 20, soft: 17 };

export const MIN_TILE = PRACTICE_TILES.min;
export const SOFT_TILE = PRACTICE_TILES.soft;
export const GAP = 1.5; // rem (24px)
/** The widest content area (82.5rem = 1320px). */
export const MAX_WIDTH = 82.5;

const fit = (width: number, tile: number) => Math.max(1, Math.floor((width + GAP) / (tile + GAP)));

export const acceptable = (n: number, cols: number) => n % cols === 0 || (n % cols) * 2 >= cols;

export function columnsFor(n: number, width: number, sizes: TileSizes = PRACTICE_TILES): number {
  if (n <= 1) return 1;
  const most = Math.min(fit(width, sizes.min), n);
  const soft = Math.min(fit(width, sizes.soft), n);
  const order = [most, most - 1];
  for (let c = most + 1; c <= soft; c++) order.push(c);
  for (let c = most - 2; c >= 2; c--) order.push(c);
  return order.find((c) => c >= 1 && acceptable(n, c)) ?? most;
}

/** The widths (rem) where the number of columns that fit changes: the bands of the grid. */
export function bandStarts(sizes: TileSizes = PRACTICE_TILES): number[] {
  const starts = new Set<number>([0]);
  for (const tile of [sizes.min, sizes.soft])
    for (let k = 2; k * tile + (k - 1) * GAP <= MAX_WIDTH; k++)
      starts.add(k * tile + (k - 1) * GAP);
  return [...starts].sort((a, b) => a - b);
}

/** One column count per band, in the order of bandStarts(). */
export function columnPlan(n: number, sizes: TileSizes = PRACTICE_TILES): number[] {
  return bandStarts(sizes).map((start) => columnsFor(n, start, sizes));
}
