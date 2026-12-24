// Speed Math on paper: which sheets a print holds and how one page is laid out. A sheet is rebuilt
// from its number, so the number printed on it also finds its answers.

import { generateSheet, type Op, type Problem } from './problems.ts';

export const PROBLEMS = [20, 50] as const;
export const SHEETS = [1, 5, 10] as const;
/** Large print has room for this many on a sheet. */
export const LARGE_PROBLEMS = 20;
export const OPS: Op[] = ['+', '-', 'x', '/'];

export interface PaperOptions {
  problems: number;
  sheets: number;
  ops: Op[];
  teens: boolean;
  large: boolean;
  answers: boolean;
}

export interface PaperSheet {
  /** Four characters, printed on the sheet and above its answers. */
  number: string;
  problems: Problem[];
}

export type SheetKind = 'fifty' | 'twenty' | 'large';

export const kindOf = (o: PaperOptions): SheetKind =>
  o.large ? 'large' : o.problems === 50 ? 'fifty' : 'twenty';

/** Problems per column, read from top to bottom: always ten, in five columns or in two. */
export const COLUMN = 10;

/** Teens only change plus and minus. */
export const teensMatter = (ops: readonly Op[]): boolean => ops.includes('+') || ops.includes('-');

/** Sheet numbers, all different. `random` gives a whole number from 0 to 65535. */
export function sheetNumbers(count: number, random: () => number): string[] {
  const numbers = new Set<string>();
  while (numbers.size < count) numbers.add(random().toString(16).toUpperCase().padStart(4, '0'));
  return [...numbers];
}

// The mix is always given, so the level only takes part in the seed and has to stay the same.
const SEED_LEVEL = 3;

export function paperSheets(o: PaperOptions, numbers: readonly string[]): PaperSheet[] {
  const ops = OPS.filter((op) => o.ops.includes(op));
  const teens = o.teens && teensMatter(ops);
  const count = o.large ? LARGE_PROBLEMS : o.problems;
  return numbers.slice(0, o.sheets).map((number) => ({
    number,
    problems: generateSheet(SEED_LEVEL, count, number, { ops, teens }),
  }));
}

/** A sheet's problems in columns, each with its number on the sheet. */
export function columns(sheet: PaperSheet): { n: number; problem: Problem }[][] {
  const out: { n: number; problem: Problem }[][] = [];
  sheet.problems.forEach((problem, i) => {
    (out[Math.floor(i / COLUMN)] ??= []).push({ n: i + 1, problem });
  });
  return out;
}

export const pageCount = (o: PaperOptions): number => o.sheets + (o.answers ? 1 : 0);
