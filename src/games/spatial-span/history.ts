// Spatial Span history: the last and best span per direction. Pure.

import type { SpatialSpanResult, StoredResult } from '../../data/results.ts';
import type { Pace } from '../../engine/math/scoring.ts';
import type { Direction } from '../../engine/span.ts';

type Stored = StoredResult<SpatialSpanResult>;

const spans = (history: readonly Stored[], d: Direction, pace?: Pace) =>
  history
    .filter((h) => h.r.ok && (pace === undefined || h.r.pace === pace))
    .map((h) => h.r.m[d])
    .filter((v): v is number => v !== undefined && v > 0);

export const lastSpan = (history: readonly Stored[], d: Direction) => spans(history, d).at(-1);

export function bestSpan(history: readonly Stored[], d: Direction, pace: Pace) {
  const values = spans(history, d, pace);
  return values.length ? Math.max(...values) : undefined;
}
