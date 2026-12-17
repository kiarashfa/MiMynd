// The puzzle run: days in a row on which that day's puzzle was solved on that day.

import { recentDays } from './daily.ts';

/** Days, newest last, that count: the puzzle of that date solved on that date. */
export function solvedOnTheDay(list: readonly { day: string; d: string; ok: boolean }[]): string[] {
  return [...new Set(list.filter((x) => x.ok && x.d === x.day).map((x) => x.d))].sort();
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
