// Go / No-Go: shapes appear one at a time; press for the "go" shape, hold back for the "stop"
// shape. Most trials are go, so pressing becomes a habit and holding back takes attention. A round
// has a fixed number of stop trials, never at the start and never three in a row, and a seeded
// pause between trials so the rhythm cannot be guessed.

import { createRng } from './rng.ts';

export const TRIALS = 40;
export const QUICK_TRIALS = 24;
export const STOP_SHARE = 0.25;
/** Presses faster than this after the shape appears are anticipations, not reactions. */
export const MIN_RT = 150;

export interface Trial {
  go: boolean;
  /** Pause before this trial, in ms. */
  gap: number;
}

export function timing(pace: 'standard' | 'relaxed') {
  return pace === 'relaxed'
    ? { window: 1000, gapMin: 1000, gapMax: 1700 }
    : { window: 700, gapMin: 700, gapMax: 1300 };
}

export function generateTrials(
  seed: string,
  count: number = TRIALS,
  pace: 'standard' | 'relaxed' = 'standard',
  share: number = STOP_SHARE,
): Trial[] {
  const r = createRng(`gonogo:v1:${count}:${seed}`);
  const stops = Math.round(count * share);
  const { gapMin, gapMax } = timing(pace);
  for (let attempt = 0; ; attempt++) {
    const slots = Array.from({ length: count - 3 }, (_, i) => i + 3);
    for (let i = slots.length - 1; i > 0; i--) {
      const j = r.int(0, i);
      [slots[i], slots[j]] = [slots[j] as number, slots[i] as number];
    }
    const stopAt = new Set(slots.slice(0, stops));
    const ok = [...stopAt].every((i) => !(stopAt.has(i - 1) && stopAt.has(i - 2)));
    if (!ok && attempt < 200) continue;
    return Array.from({ length: count }, (_, i) => ({
      go: !stopAt.has(i),
      gap: r.int(gapMin, gapMax),
    }));
  }
}

export interface GoNoGoScore {
  hits: number;
  /** Go trials with no press in time. */
  misses: number;
  /** Presses on stop trials. */
  falseAlarms: number;
  /** Median reaction time of hits, ms. */
  medianRt: number;
  /** Right answers out of all trials, 0 to 1. */
  accuracy: number;
  /** Enough real reactions to count. */
  valid: boolean;
}

/** `presses` maps trial index to reaction time in ms (first press only). */
export function scoreGoNoGo(
  trials: readonly Trial[],
  presses: ReadonlyMap<number, number>,
): GoNoGoScore {
  let hits = 0;
  let misses = 0;
  let falseAlarms = 0;
  let correctStops = 0;
  const rts: number[] = [];
  trials.forEach((t, i) => {
    const rt = presses.get(i);
    const pressed = rt !== undefined && rt >= MIN_RT;
    if (t.go) {
      if (pressed) {
        hits++;
        rts.push(rt as number);
      } else misses++;
    } else if (rt !== undefined) falseAlarms++;
    else correctStops++;
  });
  rts.sort((a, b) => a - b);
  const mid = Math.floor(rts.length / 2);
  const medianRt = rts.length
    ? rts.length % 2
      ? (rts[mid] as number)
      : Math.round(((rts[mid - 1] as number) + (rts[mid] as number)) / 2)
    : 0;
  const goCount = trials.filter((t) => t.go).length;
  return {
    hits,
    misses,
    falseAlarms,
    medianRt,
    accuracy: trials.length ? (hits + correctStops) / trials.length : 0,
    valid: hits >= goCount / 2 && falseAlarms <= (trials.length - goCount) / 2,
  };
}
