// Speed Math adaptation. It changes the mix (level) and the next goal, never the medal targets.
// Up one level after three steady runs at silver pace or better with at least 90 % right first
// time; down one level after two runs in a row below 70 % right first time.

import { median } from '../stats.ts';
import { clampLevel, MIN_LEVEL } from './problems.ts';

export interface PastRun {
  level: number;
  /** Seconds per problem. */
  spp: number;
  firstTry: number;
  activeMs: number;
  valid: boolean;
}

export const STEP_UP_RUNS = 3;
export const STEP_UP_ACCURACY = 0.9;
export const STEP_DOWN_RUNS = 2;
export const STEP_DOWN_ACCURACY = 0.7;

/** The level for the next run. `runs` are oldest first; `silver` is the silver target for a run. */
export function nextLevel(runs: readonly PastRun[], silver: (run: PastRun) => number): number {
  const valid = runs.filter((r) => r.valid);
  const last = valid.at(-1);
  if (!last) return MIN_LEVEL;
  const current = clampLevel(last.level);
  const atLevel: PastRun[] = [];
  for (let i = valid.length - 1; i >= 0 && valid[i]?.level === last.level; i--)
    atLevel.unshift(valid[i] as PastRun);

  const down = atLevel.slice(-STEP_DOWN_RUNS);
  if (down.length === STEP_DOWN_RUNS && down.every((r) => r.firstTry < STEP_DOWN_ACCURACY)) {
    return clampLevel(current - 1);
  }
  const up = atLevel.slice(-STEP_UP_RUNS);
  if (
    up.length === STEP_UP_RUNS &&
    up.every((r) => r.firstTry >= STEP_UP_ACCURACY) &&
    (median(up.map((r) => r.spp / silver(r))) ?? Infinity) <= 1
  ) {
    return clampLevel(current + 1);
  }
  return current;
}

/**
 * The next goal in ms for the same sheet: a small step (3 %) below the recent median, never
 * below the personal best. Undefined until there is a valid run.
 */
export function nextGoal(runs: readonly PastRun[]): number | undefined {
  const times = runs.filter((r) => r.valid).map((r) => r.activeMs);
  if (times.length === 0) return undefined;
  const best = Math.min(...times);
  const recent = median(times.slice(-3)) ?? best;
  return Math.round(Math.max(best, recent * 0.97));
}
