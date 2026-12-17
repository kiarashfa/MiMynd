// N-Back with positions on a 3 by 3 grid. A trial is a target when its square is the one shown
// n trials earlier. Every round has a fixed number of targets and a few near misses (the square
// from one step too early or too late), so a round is never too easy by chance. The level moves
// up or down from the number of errors.

import { createRng } from './rng.ts';

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 4;
export const CELLS = 9;
export const TARGETS = 6;
export const LURES = 3;
/** Trials after the first n, which can never be targets. */
export const SCORED_TRIALS = 20;
export const QUICK_SCORED_TRIALS = 12;

export interface NBackRound {
  level: number;
  /** Square per trial, 0 to 8, row by row. */
  cells: number[];
  /** Trial indexes that are targets. */
  targets: number[];
}

const clampLevel = (n: number) => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.round(n)));

/** Picks `count` distinct items from `items`, the same for the same rng state. */
function sample(items: number[], count: number, next: () => number): number[] {
  const bag = [...items];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [bag[i], bag[j]] = [bag[j] as number, bag[i] as number];
  }
  return bag.slice(0, count);
}

export function generateRound(
  level: number,
  seed: string,
  scored: number = SCORED_TRIALS,
): NBackRound {
  const n = clampLevel(level);
  const rng = createRng(`nback:v1:${n}:${scored}:${seed}`);
  const total = n + scored;
  const positions = Array.from({ length: scored }, (_, i) => n + i);
  const targetCount = Math.round((TARGETS * scored) / SCORED_TRIALS);
  const targets = new Set(sample(positions, targetCount, rng.next));
  const lureSlots = new Set(
    sample(
      positions.filter((i) => !targets.has(i)),
      Math.round((LURES * scored) / SCORED_TRIALS),
      rng.next,
    ),
  );
  const cells: number[] = [];
  for (let i = 0; i < total; i++) {
    const back = i >= n ? (cells[i - n] as number) : -1;
    if (targets.has(i)) {
      cells.push(back);
      continue;
    }
    if (lureSlots.has(i)) {
      // One step too late, or (from 2-back up) one step too early.
      const options = [i - n - 1, n > 1 ? i - n + 1 : -1]
        .filter((j) => j >= 0 && j < i)
        .map((j) => cells[j] as number)
        .filter((c) => c !== back);
      if (options.length) {
        cells.push(rng.pick(options));
        continue;
      }
    }
    // Any other square, and never the one just shown, so each trial is visibly new.
    const previous = i > 0 ? cells[i - 1] : -1;
    const open = Array.from({ length: CELLS }, (_, c) => c).filter(
      (c) => c !== back && c !== previous,
    );
    cells.push(rng.pick(open));
  }
  return { level: n, cells, targets: [...targets].sort((a, b) => a - b) };
}

export interface NBackScore {
  hits: number;
  misses: number;
  falseAlarms: number;
  correctRejections: number;
  /** Right answers out of the trials that could be scored, 0 to 1. */
  accuracy: number;
  /** Sensitivity (d prime) with the log-linear correction, so it stays finite. */
  dPrime: number;
}

/** Scores the trials where the player said "match". Trials before the nth are not scored. */
export function scoreRound(round: NBackRound, responses: Iterable<number>): NBackScore {
  const said = new Set(responses);
  const targets = new Set(round.targets);
  let hits = 0;
  let misses = 0;
  let falseAlarms = 0;
  let correctRejections = 0;
  for (let i = round.level; i < round.cells.length; i++) {
    if (targets.has(i)) {
      if (said.has(i)) hits++;
      else misses++;
    } else if (said.has(i)) falseAlarms++;
    else correctRejections++;
  }
  const scored = round.cells.length - round.level;
  const hitRate = (hits + 0.5) / (targets.size + 1);
  const faRate = (falseAlarms + 0.5) / (scored - targets.size + 1);
  return {
    hits,
    misses,
    falseAlarms,
    correctRejections,
    accuracy: scored ? (hits + correctRejections) / scored : 0,
    dPrime: inverseNormal(hitRate) - inverseNormal(faRate),
  };
}

/**
 * Errors (misses plus false alarms) in a full round at or below this move the level up, at or
 * above `DOWN_AT` down. Shorter rounds scale both limits.
 */
export const UP_AT = 2;
export const DOWN_AT = 6;

export function nextLevel(
  level: number,
  score: Pick<NBackScore, 'misses' | 'falseAlarms'>,
  scored: number = SCORED_TRIALS,
) {
  const errors = score.misses + score.falseAlarms;
  if (errors <= Math.round((UP_AT * scored) / SCORED_TRIALS)) return clampLevel(level + 1);
  if (errors >= Math.round((DOWN_AT * scored) / SCORED_TRIALS)) return clampLevel(level - 1);
  return clampLevel(level);
}

/**
 * One number for a round that can be compared across levels: the level, plus or minus half a
 * level for accuracy above or below 75 percent. 2-back at 100 percent is 2.5, at 50 percent 1.5.
 */
export function effectiveLevel(level: number, accuracy: number): number {
  return Math.max(0.5, Math.round((level + (accuracy - 0.75) * 2) * 100) / 100);
}

/** Display and response timing per trial, in ms. */
export function trialTiming(pace: 'standard' | 'relaxed') {
  return pace === 'relaxed' ? { show: 800, trial: 4000 } : { show: 500, trial: 3000 };
}

/** Inverse of the standard normal distribution (Acklam's rational approximation). */
export function inverseNormal(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [
    -39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472,
    2.50662827745924,
  ];
  const b = [
    -54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857,
  ];
  const c = [
    -0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373,
    4.37466414146497, 2.93816398269878,
  ];
  const d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
  const low = 0.02425;
  const poly = (k: number[], x: number) => k.reduce((sum, v) => sum * x + v, 0);
  if (p < low) {
    const q = Math.sqrt(-2 * Math.log(p));
    return poly(c, q) / (poly(d, q) * q + 1);
  }
  if (p > 1 - low) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -poly(c, q) / (poly(d, q) * q + 1);
  }
  const q = p - 0.5;
  const r = q * q;
  return (poly(a, r) * q) / (poly(b, r) * r + 1);
}
