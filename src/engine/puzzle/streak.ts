// The puzzle run: days in a row on which that day's puzzle was solved on that day.

import { recentDays } from './daily.ts';

/** A solve with more hints than this still shows as solved but does not extend the run. */
export const HINTS_THAT_COUNT = 3;

export interface Solve {
  /** The day it was finished. */
  day: string;
  /** The puzzle's date. */
  d: string;
  ok: boolean;
  /** Hints used. */
  h?: number;
  /** The day it was begun, when that differs: a puzzle finished after midnight still counts. */
  began?: string;
}

/** Days, newest last, that count: the puzzle of that date solved on that date without leaning on hints. */
export function solvedOnTheDay(list: readonly Solve[]): string[] {
  return [
    ...new Set(
      list
        .filter((x) => x.ok && (x.h ?? 0) <= HINTS_THAT_COUNT && (x.d === x.day || x.d === x.began))
        .map((x) => x.d),
    ),
  ].sort();
}

/** The current run up to today (a run still counts until today's puzzle is missed). */
export function puzzleRun(days: readonly string[], today: string): number {
  const set = new Set(days);
  const start = set.has(today) ? 0 : 1;
  let run = 0;
  for (const day of recentDays(today, 400).slice(start)) {
    if (!set.has(day)) break;
    run++;
  }
  return run;
}

/** The day a run first reached `length`, if ever. */
export function runReached(days: readonly string[], length: number): string | undefined {
  const sorted = [...days].sort();
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const day = sorted[i] as string;
    run = prev && recentDays(day, 2)[1] === prev ? run + 1 : 1;
    if (run >= length) return day;
  }
  return undefined;
}
