// Turns stored results and self-checks into Brain Profile points, medals, personal bests and the
// plateau signal. Pure, so it can be tested without a browser.

import type {
  GameResult,
  ReadAloudResult,
  SpeedMathResult,
  StoredResult,
} from '../../data/results.ts';
import type { SelfCheckPayload, Stored } from '../../data/sessions.ts';
import type { BadgeFacts } from '../../engine/badges.ts';
import { medalFor, targetsFor, type Medal } from '../../engine/math/scoring.ts';
import type { Axis, Point } from '../../engine/profile.ts';

/** Axes that have at least one feed today. Working memory joins with the memory games. */
export const FED_AXES: Axis[] = ['speed', 'calculation', 'reading', 'recall', 'attention'];

/** Runs on one sheet without a new best before a best counts as a leap. */
export const PLATEAU_RUNS = 8;

const MEDAL: Record<'g' | 's' | 'b', Medal> = { g: 'gold', s: 'silver', b: 'bronze' };

export function speedMathMedal(r: SpeedMathResult): Medal | null {
  if (!r.ok) return null;
  if (r.m.md) return MEDAL[r.m.md];
  return medalFor(r.m.ms / r.c.n / 1000, targetsFor(r.c.f, r.im, r.pace));
}

const smKey = (r: SpeedMathResult) => `speed-math:${r.c.f}:${r.c.n}:${r.im}:${r.pace}`;
const raKey = (r: ReadAloudResult) => `read-aloud:${r.c.len}`;

/** The series a result belongs to for personal bests, or undefined when it has none. */
export function bestKey(r: GameResult): string | undefined {
  if (r.g === 'speed-math') return smKey(r);
  return r.c.len === 'own' ? undefined : raKey(r);
}

/** Higher is better for this result's main figure. */
const score = (r: GameResult) => (r.g === 'speed-math' ? -r.m.ms : r.m.wpm);

export function points(
  results: readonly StoredResult[],
  checks: readonly Stored<SelfCheckPayload>[],
): Point[] {
  const out: Point[] = [];
  for (const { r, ts } of results) {
    if (!r.ok) continue;
    if (r.g === 'speed-math') {
      // Seconds per problem, adjusted for accuracy so rushing with mistakes does not look better.
      const spp = r.m.ms / r.c.n / 1000 / Math.max(r.m.ft, 0.5);
      out.push({
        axis: 'calculation',
        group: 'speed-math',
        series: `speed-math:${r.c.f}:${r.im}:${r.pace}:${r.c.l}`,
        better: 'lower',
        value: spp,
        ts,
      });
    } else if (r.c.len !== 'own') {
      out.push({
        axis: 'reading',
        group: 'read-aloud',
        series: raKey(r),
        better: 'higher',
        value: r.m.wpm,
        ts,
      });
    }
  }
  for (const { p, ts } of checks) {
    if (p.c !== undefined)
      out.push({
        axis: 'speed',
        group: 'counting',
        series: 'counting',
        better: 'lower',
        value: p.c,
        ts,
      });
    if (p.sm !== undefined)
      out.push({
        axis: 'speed',
        group: 'stroop-reading',
        series: 'stroop-reading',
        better: 'lower',
        value: p.sm,
        ts,
      });
    if (p.sm !== undefined && p.sx !== undefined && p.sm > 0) {
      out.push({
        axis: 'attention',
        group: 'stroop-interference',
        series: 'stroop-interference',
        better: 'lower',
        value: p.sx / p.sm,
        ts,
      });
    }
    if (p.r !== undefined)
      out.push({
        axis: 'recall',
        group: 'word-recall',
        series: 'word-recall',
        better: 'higher',
        value: p.r,
        ts,
      });
  }
  return out;
}

export interface BestEvent {
  day: string;
  key: string;
  leap: boolean;
}

/** New personal bests in order: a result better than every earlier valid one on the same series. */
export function bestEvents(results: readonly StoredResult[]): BestEvent[] {
  const best = new Map<string, number>();
  const since = new Map<string, number>();
  const events: BestEvent[] = [];
  for (const { r, day } of results) {
    const key = bestKey(r);
    if (!key || !r.ok) continue;
    const previous = best.get(key);
    const value = score(r);
    if (previous === undefined) {
      best.set(key, value);
      since.set(key, 0);
    } else if (value > previous) {
      events.push({ day, key, leap: (since.get(key) ?? 0) >= PLATEAU_RUNS });
      best.set(key, value);
      since.set(key, 0);
    } else since.set(key, (since.get(key) ?? 0) + 1);
  }
  return events;
}

/** Runs since the last best on the most played series, when that is a plateau. */
export function plateau(results: readonly StoredResult[]): number | undefined {
  const counts = new Map<string, number>();
  for (const { r } of results) {
    const key = bestKey(r);
    if (key && r.ok) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!top) return undefined;
  let bestValue = -Infinity;
  let since = 0;
  for (const { r } of results) {
    if (!r.ok || bestKey(r) !== top) continue;
    const value = score(r);
    if (value > bestValue) {
      bestValue = value;
      since = 0;
    } else since += 1;
  }
  return since >= PLATEAU_RUNS ? since : undefined;
}

export function medalFacts(results: readonly StoredResult[]): BadgeFacts['medals'] {
  return results.flatMap(({ r, day }) => {
    if (r.g !== 'speed-math') return [];
    const medal = speedMathMedal(r);
    return medal ? [{ day, medal }] : [];
  });
}

export function medalTally(results: readonly StoredResult[]): Record<Medal, number> {
  const tally: Record<Medal, number> = { gold: 0, silver: 0, bronze: 0 };
  for (const m of medalFacts(results)) tally[m.medal] += 1;
  return tally;
}

/** Best value per series, for the personal bests list. */
export function personalBests(
  results: readonly StoredResult[],
): { key: string; result: GameResult }[] {
  const best = new Map<string, GameResult>();
  for (const { r } of results) {
    const key = bestKey(r);
    if (!key || !r.ok) continue;
    const current = best.get(key);
    if (!current || score(r) > score(current)) best.set(key, r);
  }
  return [...best.entries()].map(([key, result]) => ({ key, result }));
}
