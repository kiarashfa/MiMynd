// Read Aloud history: bests and comparisons in words per minute (higher is quicker). Pure.

import type { ReadAloudResult, StoredResult } from '../../data/results.ts';
import type { PassageLength } from '../../engine/reading.ts';
import { mean } from '../../engine/stats.ts';

type Stored = StoredResult<ReadAloudResult>;
export type ReadKind = PassageLength | 'own';

export type ReadInsight =
  | { kind: 'first' }
  | { kind: 'best' }
  | { kind: 'faster' | 'slower'; diff: number }
  | { kind: 'steady' };

const valid = (history: readonly Stored[], len: ReadKind) =>
  history.filter((h) => h.r.ok && h.r.c.len === len).map((h) => h.r.m.wpm);

export function bestWpm(history: readonly Stored[], len: ReadKind): number | undefined {
  const rates = valid(history, len);
  return rates.length ? Math.max(...rates) : undefined;
}

/** How a reading compares with the last five earlier readings of the same length. */
export function readInsight(earlier: readonly Stored[], len: ReadKind, wpm: number): ReadInsight {
  const rates = valid(earlier, len);
  if (rates.length === 0) return { kind: 'first' };
  if (wpm > Math.max(...rates)) return { kind: 'best' };
  const average = mean(rates.slice(-5)) ?? wpm;
  const diff = wpm - average;
  if (Math.abs(diff) < average * 0.03) return { kind: 'steady' };
  return diff > 0 ? { kind: 'faster', diff } : { kind: 'slower', diff: -diff };
}

/** Passage ids in the order they were read. */
export const readIds = (history: readonly Stored[]) => history.map((h) => h.r.c.p);
