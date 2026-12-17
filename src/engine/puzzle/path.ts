// Path Memory: a route through a grid lights up one cell at a time; then you trace it again from
// the first cell to the last. A route never crosses itself and makes at least three turns, so it
// is worth remembering.

import { createRng } from '../rng.ts';

export const GRID = 5;
export const LENGTH = 8;
/** How many times the route may be shown. */
export const SHOWS = 3;

export interface PathPuzzle {
  /** Cells, row by row (0 to GRID * GRID - 1), in route order. */
  cells: number[];
}

const neighbors = (cell: number) => {
  const r = Math.floor(cell / GRID);
  const c = cell % GRID;
  return [
    r > 0 ? cell - GRID : -1,
    r < GRID - 1 ? cell + GRID : -1,
    c > 0 ? cell - 1 : -1,
    c < GRID - 1 ? cell + 1 : -1,
  ].filter((n) => n >= 0);
};

export function turns(cells: readonly number[]): number {
  let count = 0;
  for (let i = 2; i < cells.length; i++) {
    const a = (cells[i - 1] as number) - (cells[i - 2] as number);
    const b = (cells[i] as number) - (cells[i - 1] as number);
    if (a !== b) count++;
  }
  return count;
}

export const adjacent = (a: number, b: number) => neighbors(a).includes(b);

export function makePath(seed: string): PathPuzzle {
  const r = createRng(`path:v1:${seed}`);
  for (;;) {
    const cells = [r.int(0, GRID * GRID - 1)];
    while (cells.length < LENGTH) {
      const open = neighbors(cells.at(-1) as number).filter((n) => !cells.includes(n));
      if (!open.length) break;
      cells.push(r.pick(open));
    }
    if (cells.length === LENGTH && turns(cells) >= 3) return { cells };
  }
}
