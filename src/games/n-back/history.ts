// N-Back history: the level to play next and the best effective level so far. Pure.

import type { NBackResult, StoredResult } from '../../data/results.ts';
import { effectiveLevel, MIN_LEVEL, nextLevel } from '../../engine/nback.ts';
import type { Pace } from '../../engine/math/scoring.ts';

type Stored = StoredResult<NBackResult>;

/** The level after the latest counted round, or 1 to begin. */
export function levelFor(history: readonly Stored[]): number {
  const last = history.findLast((h) => h.r.ok)?.r;
  if (!last) return MIN_LEVEL;
  return nextLevel(last.c.n, { misses: last.m.mi, falseAlarms: last.m.fa }, last.c.t);
}

export function bestFor(history: readonly Stored[], pace: Pace): number | undefined {
  const values = history
    .filter((h) => h.r.ok && h.r.pace === pace)
    .map((h) => effectiveLevel(h.r.c.n, h.r.m.acc));
  return values.length ? Math.max(...values) : undefined;
}
