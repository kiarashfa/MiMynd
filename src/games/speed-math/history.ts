// Speed Math history: what the next run looks like and how a finished run compares, worked out
// from stored results. Pure functions, so they can be tested without a browser.

import type { SpeedMathResult, StoredResult } from '../../data/results.ts';
import { nextGoal, nextLevel, type PastRun } from '../../engine/math/adaptive.ts';
import { targetsFor, type Format, type InputMethod, type Pace } from '../../engine/math/scoring.ts';
import { mean } from '../../engine/stats.ts';

export interface SheetKey {
  format: Format;
  count: number;
  input: InputMethod;
  pace: Pace;
}

type Stored = StoredResult<SpeedMathResult>;

export const toPastRun = (r: SpeedMathResult): PastRun => ({
  level: r.c.l,
  spp: r.m.ms / r.c.n / 1000,
  firstTry: r.m.ft,
  activeMs: r.m.ms,
  valid: r.ok,
});

const sameSheet = (r: SpeedMathResult, key: SheetKey) =>
  r.c.f === key.format && r.c.n === key.count && r.im === key.input && r.pace === key.pace;

/** The mix level for the next run. Skill carries over between formats, lengths and inputs. */
export function levelFor(history: readonly Stored[]): number {
  const silver = new Map<PastRun, number>();
  const runs = history.map((h) => {
    const run = toPastRun(h.r);
    silver.set(run, targetsFor(h.r.c.f, h.r.im, h.r.pace).silver);
    return run;
  });
  return nextLevel(runs, (run) => silver.get(run) ?? Infinity);
}

export function sheetRuns(history: readonly Stored[], key: SheetKey): PastRun[] {
  return history.filter((h) => sameSheet(h.r, key)).map((h) => toPastRun(h.r));
}

/** Best time in ms for this exact sheet, input and pace. */
export function bestFor(history: readonly Stored[], key: SheetKey): number | undefined {
  const times = sheetRuns(history, key)
    .filter((r) => r.valid)
    .map((r) => r.activeMs);
  return times.length ? Math.min(...times) : undefined;
}

export function goalFor(history: readonly Stored[], key: SheetKey): number | undefined {
  return nextGoal(sheetRuns(history, key));
}

export type Insight =
  | { kind: 'first' }
  | { kind: 'best' }
  | { kind: 'faster' | 'slower'; diffMs: number }
  | { kind: 'steady' };

/** How a finished run compares with the last five earlier runs of the same sheet. */
export function insightFor(earlier: readonly Stored[], key: SheetKey, activeMs: number): Insight {
  const runs = sheetRuns(earlier, key).filter((r) => r.valid);
  if (runs.length === 0) return { kind: 'first' };
  if (activeMs < Math.min(...runs.map((r) => r.activeMs))) return { kind: 'best' };
  const average = mean(runs.slice(-5).map((r) => r.activeMs)) ?? activeMs;
  const diff = average - activeMs;
  if (Math.abs(diff) < average * 0.03) return { kind: 'steady' };
  return diff > 0 ? { kind: 'faster', diffMs: diff } : { kind: 'slower', diffMs: -diff };
}
