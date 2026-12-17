// Mini Sudoku, 4 by 4 (boxes of 2 by 2) and 6 by 6 (boxes of 2 rows by 3 columns). A full grid is
// built from the seed, then clues are taken away one by one as long as the puzzle keeps exactly
// one solution.

import { createRng, type Rng } from '../rng.ts';
import { shuffle } from '../shuffle.ts';

export type Size = 4 | 6;
/** Cells row by row; 0 is empty. */
export type Grid = number[];

export interface Sudoku {
  size: Size;
  puzzle: Grid;
  solution: Grid;
}

const BOX: Record<Size, { rows: number; cols: number }> = {
  4: { rows: 2, cols: 2 },
  6: { rows: 2, cols: 3 },
};
/** Clues are never taken below this many, so the puzzle stays friendly. */
export const MIN_CLUES: Record<Size, number> = { 4: 6, 6: 14 };

export function boxOf(size: Size, cell: number): number {
  const { rows, cols } = BOX[size];
  const r = Math.floor(cell / size);
  const c = cell % size;
  return Math.floor(r / rows) * (size / cols) + Math.floor(c / cols);
}

/** Cells that share a row, column or box with `cell`. */
export function peers(size: Size, cell: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < size * size; k++) {
    if (k === cell) continue;
    const sameRow = Math.floor(k / size) === Math.floor(cell / size);
    const sameCol = k % size === cell % size;
    if (sameRow || sameCol || boxOf(size, k) === boxOf(size, cell)) out.push(k);
  }
  return out;
}

const allowed = (size: Size, grid: Grid, cell: number, v: number) =>
  peers(size, cell).every((p) => grid[p] !== v);

/** Number of solutions, counting up to `limit`. */
export function countSolutions(size: Size, grid: Grid, limit = 2): number {
  const cell = grid.indexOf(0);
  if (cell < 0) return 1;
  let total = 0;
  for (let v = 1; v <= size && total < limit; v++) {
    if (!allowed(size, grid, cell, v)) continue;
    grid[cell] = v;
    total += countSolutions(size, grid, limit - total);
    grid[cell] = 0;
  }
  return total;
}

function fill(size: Size, grid: Grid, r: Rng): boolean {
  const cell = grid.indexOf(0);
  if (cell < 0) return true;
  const values = shuffle(
    r,
    Array.from({ length: size }, (_, i) => i + 1),
  );
  for (const v of values) {
    if (!allowed(size, grid, cell, v)) continue;
    grid[cell] = v;
    if (fill(size, grid, r)) return true;
    grid[cell] = 0;
  }
  return false;
}

export function makeSudoku(seed: string, size: Size): Sudoku {
  const r = createRng(`sudoku:v1:${size}:${seed}`);
  const solution: Grid = Array.from({ length: size * size }, () => 0);
  fill(size, solution, r);
  const puzzle = [...solution];
  const order = shuffle(
    r,
    Array.from({ length: size * size }, (_, i) => i),
  );
  let clues = size * size;
  for (const cell of order) {
    if (clues <= MIN_CLUES[size]) break;
    const keep = puzzle[cell] as number;
    puzzle[cell] = 0;
    if (countSolutions(size, [...puzzle]) === 1) clues--;
    else puzzle[cell] = keep;
  }
  return { size, puzzle, solution };
}

/** Cells whose value clashes with another cell in its row, column or box. */
export function conflicts(size: Size, grid: Grid): Set<number> {
  const out = new Set<number>();
  grid.forEach((v, cell) => {
    if (v && peers(size, cell).some((p) => grid[p] === v)) out.add(cell);
  });
  return out;
}

export const solved = (s: Sudoku, grid: Grid) => grid.every((v, i) => v === s.solution[i]);
