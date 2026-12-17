// The Brain Profile: six axes, each an index against your own start (start = 100). A metric's
// start is the median of its first five valid results; "now" is the median of the last seven. No
// index shows before three results, and display values stay between 50 and 200.

import { median } from './stats.ts';

export type Axis = 'speed' | 'calculation' | 'reading' | 'workingMemory' | 'recall' | 'attention';
export const AXES: Axis[] = [
  'speed',
  'calculation',
  'reading',
  'workingMemory',
  'recall',
  'attention',
];

export type Better = 'lower' | 'higher';

/** One measured value. Series with different conditions (input method, length) never mix. */
export interface Point {
  axis: Axis;
  /** A feed, for example `speed-math`; an axis averages its feeds. */
  group: string;
  /** Same conditions within a feed, for example `speed-math:sheet:touch:standard:3`. */
  series: string;
  better: Better;
  value: number;
  ts: number;
}

export const BASELINE_RUNS = 5;
export const MIN_RUNS = 3;
export const CURRENT_RUNS = 7;
export const INDEX_MIN = 50;
export const INDEX_MAX = 200;

export const clampIndex = (v: number) => Math.min(INDEX_MAX, Math.max(INDEX_MIN, v));

export interface SeriesIndex {
  index?: number;
  count: number;
  /** Results still needed before an index shows. */
  needed: number;
}

export function seriesIndex(values: readonly number[], better: Better): SeriesIndex {
  const count = values.length;
  if (count < MIN_RUNS) return { count, needed: MIN_RUNS - count };
  const baseline = median(values.slice(0, BASELINE_RUNS)) as number;
  const current = median(values.slice(-CURRENT_RUNS)) as number;
  if (baseline <= 0 || current <= 0) return { count, needed: 0 };
  const index = better === 'lower' ? (100 * baseline) / current : (100 * current) / baseline;
  return { index, count, needed: 0 };
}

/** The index after each value (undefined until there are enough). */
export function seriesTrend(values: readonly number[], better: Better): (number | undefined)[] {
  return values.map((_, i) => seriesIndex(values.slice(0, i + 1), better).index);
}

export interface AxisState {
  axis: Axis;
  /** Unclamped index, when at least one feed is ready. */
  index?: number;
  /** Fewest results any series of this axis still needs (0 when ready). */
  needed: number;
  trend: { ts: number; index: number }[];
}

function bySeries(points: readonly Point[]) {
  const map = new Map<string, Point[]>();
  for (const p of [...points].sort((a, b) => a.ts - b.ts)) {
    const list = map.get(p.series) ?? [];
    list.push(p);
    map.set(p.series, list);
  }
  return map;
}

/**
 * Each feed uses its most recently active series that has enough results (conditions such as the
 * Speed Math mix change over time); the axis is the mean of its feeds.
 */
export function profile(points: readonly Point[], axes: readonly Axis[]): AxisState[] {
  return axes.map((axis) => {
    const series = bySeries(points.filter((p) => p.axis === axis));
    if (series.size === 0) return { axis, needed: MIN_RUNS, trend: [] };
    const groups = new Map<string, Point[][]>();
    for (const list of series.values()) {
      const g = list[0]?.group as string;
      groups.set(g, [...(groups.get(g) ?? []), list]);
    }
    const indices: number[] = [];
    let trend: AxisState['trend'] = [];
    let needed = MIN_RUNS;
    for (const lists of groups.values()) {
      for (const list of lists) needed = Math.min(needed, Math.max(0, MIN_RUNS - list.length));
      const ready = lists
        .filter((l) => l.length >= MIN_RUNS)
        .sort((a, b) => (b.at(-1)?.ts ?? 0) - (a.at(-1)?.ts ?? 0))[0];
      if (!ready) continue;
      const values = ready.map((p) => p.value);
      const better = ready[0]?.better ?? 'higher';
      const index = seriesIndex(values, better).index;
      if (index === undefined) continue;
      indices.push(index);
      if (ready.length > trend.length) {
        trend = seriesTrend(values, better).flatMap((v, i) =>
          v === undefined ? [] : [{ ts: ready[i]?.ts ?? 0, index: v }],
        );
      }
    }
    const index = indices.length ? indices.reduce((s, v) => s + v, 0) / indices.length : undefined;
    return { axis, index, needed: index === undefined ? Math.max(needed, 1) : 0, trend };
  });
}
