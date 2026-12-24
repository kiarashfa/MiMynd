// Turns stored results and self-checks into Brain Profile points, medals, personal bests and the
// plateau signal. Pure, so it can be tested without a browser.

import type {
  GameResult,
  NameFaceResult,
  ReadAloudResult,
  RuleSwitchResult,
  SpeedMathResult,
  StoredResult,
  WordListResult,
} from '../../data/results.ts';
import { langKey } from '../../data/language.ts';
import type { SelfCheckPayload, Stored } from '../../data/sessions.ts';
import type { BadgeFacts } from '../../engine/badges.ts';
import { medalFor, targetsFor, type Medal } from '../../engine/math/scoring.ts';
import { effectiveLevel } from '../../engine/nback.ts';
import type { Axis, Point } from '../../engine/profile.ts';

/** Axes that have at least one feed today. */
export const FED_AXES: Axis[] = [
  'speed',
  'calculation',
  'reading',
  'workingMemory',
  'recall',
  'attention',
];

/** Runs on one sheet without a new best before a best counts as a leap. */
export const PLATEAU_RUNS = 8;

const MEDAL: Record<'g' | 's' | 'b', Medal> = { g: 'gold', s: 'silver', b: 'bronze' };

export function speedMathMedal(r: SpeedMathResult): Medal | null {
  if (!r.ok) return null;
  if (r.m.md) return MEDAL[r.m.md];
  return medalFor(r.m.ms / r.c.n / 1000, targetsFor(r.c.f, r.im, r.pace));
}

const nameFaceSeries = (r: NameFaceResult) =>
  (r.c.m === 'recall'
    ? `name-face:recall:${r.c.tr ?? 1}:${r.pace}`
    : `name-face:${r.c.n}:${r.pace}`) + langKey(r.c);
const smKey = (r: SpeedMathResult) => `speed-math:${r.c.f}:${r.c.n}:${r.im}:${r.pace}`;
const rsKey = (r: RuleSwitchResult) => `rule-switch:${r.c.w}:${r.c.l}:${r.im}:${r.pace}`;
const wlKey = (r: WordListResult) => `word-list:${r.c.n}:${r.pace}${langKey(r.c)}`;
const raKey = (r: ReadAloudResult) => `read-aloud:${r.c.len}${langKey(r.c)}`;

export interface BestEntry {
  /** The series, for example `speed-math:sheet:20:touch:standard` or `spatial-span:b:standard`. */
  key: string;
  /** Higher is better. */
  value: number;
}

/** The personal-best series a result counts for (a Spatial Span run can count for two). */
export function bestEntries(r: GameResult): BestEntry[] {
  switch (r.g) {
    case 'speed-math':
      return [{ key: smKey(r), value: -r.m.ms }];
    case 'read-aloud':
      return r.c.len === 'own' ? [] : [{ key: raKey(r), value: r.m.wpm }];
    case 'n-back':
      return [{ key: `n-back:${r.pace}`, value: effectiveLevel(r.c.n, r.m.acc) }];
    case 'spatial-span':
      return (['f', 'b'] as const).flatMap((d) => {
        const span = r.m[d];
        return span ? [{ key: `spatial-span:${d}:${r.pace}`, value: span }] : [];
      });
    case 'word-list':
      return [{ key: wlKey(r), value: r.m.f }];
    case 'name-face':
      return [{ key: nameFaceSeries(r), value: r.m.f }];
    case 'picture-recall':
      return [{ key: `picture-recall:${r.c.l}:${r.pace}`, value: r.m.h - r.m.fa }];
    case 'go-no-go':
      return [{ key: `go-no-go:${r.im}:${r.pace}`, value: -r.m.rt }];
    case 'trail-making':
      return (['a', 'b'] as const).flatMap((p) => {
        const ms = r.m[p];
        return ms ? [{ key: `trail-making:${p}:${r.im}:${r.pace}`, value: -ms }] : [];
      });
    case 'visual-search':
      return [{ key: `visual-search:${r.c.l}:${r.im}:${r.pace}`, value: -r.m.ms }];
    case 'rule-switch':
      return [{ key: rsKey(r), value: -r.m.ms }];
  }
}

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
    } else if (r.g === 'read-aloud') {
      if (r.c.len !== 'own')
        out.push({
          axis: 'reading',
          group: 'read-aloud',
          series: raKey(r),
          better: 'higher',
          value: r.m.wpm,
          ts,
        });
    } else if (r.g === 'n-back') {
      out.push({
        axis: 'workingMemory',
        group: 'n-back',
        series: `n-back:${r.pace}`,
        better: 'higher',
        value: effectiveLevel(r.c.n, r.m.acc),
        ts,
      });
    } else if (r.g === 'spatial-span') {
      for (const d of ['f', 'b'] as const) {
        const span = r.m[d];
        if (span)
          out.push({
            axis: 'workingMemory',
            group: `spatial-span-${d}`,
            series: `spatial-span:${d}:${r.pace}`,
            better: 'higher',
            value: span,
            ts,
          });
      }
    } else if (r.g === 'go-no-go') {
      out.push(
        {
          axis: 'speed',
          group: 'go-no-go-rt',
          series: `go-no-go:rt:${r.im}:${r.pace}`,
          better: 'lower',
          value: r.m.rt,
          ts,
        },
        {
          axis: 'attention',
          group: 'go-no-go-accuracy',
          series: `go-no-go:acc:${r.pace}`,
          better: 'higher',
          value: r.m.acc,
          ts,
        },
      );
    } else if (r.g === 'trail-making') {
      if (r.m.a)
        out.push({
          axis: 'speed',
          group: 'trail-a',
          series: `trail-making:a:${r.im}:${r.pace}`,
          better: 'lower',
          value: r.m.a,
          ts,
        });
      if (r.m.b)
        out.push({
          axis: 'attention',
          group: 'trail-b',
          series: `trail-making:b:${r.im}:${r.pace}`,
          better: 'lower',
          value: r.m.b,
          ts,
        });
    } else if (r.g === 'visual-search') {
      out.push({
        axis: 'attention',
        group: 'visual-search',
        series: `visual-search:${r.c.l}:${r.im}:${r.pace}`,
        better: 'lower',
        value: r.m.ms,
        ts,
      });
    } else if (r.g === 'rule-switch') {
      out.push({
        axis: 'attention',
        group: 'rule-switch',
        series: rsKey(r),
        better: 'lower',
        value: r.m.ms,
        ts,
      });
    } else if (r.g === 'picture-recall') {
      out.push({
        axis: 'recall',
        group: 'picture-recall',
        series: `picture-recall:${r.c.l}:${r.pace}`,
        better: 'higher',
        value: Math.max(0, r.m.h - r.m.fa),
        ts,
      });
    } else if (r.g === 'name-face') {
      out.push({
        axis: 'recall',
        group: `name-face-${r.c.m}`,
        series: nameFaceSeries(r),
        better: 'higher',
        value: r.m.f,
        ts,
      });
    } else {
      out.push({
        axis: 'recall',
        group: 'word-list',
        series: wlKey(r),
        better: 'higher',
        value: r.m.f,
        ts,
      });
    }
  }
  for (const { p, ts } of checks) {
    const language = langKey(p);
    if (p.c !== undefined)
      out.push({
        axis: 'speed',
        group: 'counting',
        series: `counting${language}`,
        better: 'lower',
        value: p.c,
        ts,
      });
    if (p.sm !== undefined)
      out.push({
        axis: 'speed',
        group: 'stroop-reading',
        series: `stroop-reading${language}`,
        better: 'lower',
        value: p.sm,
        ts,
      });
    if (p.sm !== undefined && p.sx !== undefined && p.sm > 0) {
      out.push({
        axis: 'attention',
        group: 'stroop-interference',
        series: `stroop-interference${language}`,
        better: 'lower',
        value: p.sx / p.sm,
        ts,
      });
    }
    if (p.r !== undefined)
      out.push({
        axis: 'recall',
        group: 'word-recall',
        series: `word-recall${language}`,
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
    if (!r.ok) continue;
    for (const { key, value } of bestEntries(r)) {
      const previous = best.get(key);
      if (previous === undefined) {
        best.set(key, value);
        since.set(key, 0);
      } else if (value > previous) {
        events.push({ day, key, leap: (since.get(key) ?? 0) >= PLATEAU_RUNS });
        best.set(key, value);
        since.set(key, 0);
      } else since.set(key, (since.get(key) ?? 0) + 1);
    }
  }
  return events;
}

/** Runs since the last best on the most played series, when that is a plateau. */
export function plateau(results: readonly StoredResult[]): number | undefined {
  const counts = new Map<string, number>();
  for (const { r } of results) {
    if (!r.ok) continue;
    for (const { key } of bestEntries(r)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!top) return undefined;
  let bestValue = -Infinity;
  let since = 0;
  for (const { r } of results) {
    if (!r.ok) continue;
    const entry = bestEntries(r).find((e) => e.key === top);
    if (!entry) continue;
    if (entry.value > bestValue) {
      bestValue = entry.value;
      since = 0;
    } else since += 1;
  }
  return since >= PLATEAU_RUNS ? since : undefined;
}

/** Every exercise played, oldest first: game results and self-checks. */
export function playedFacts(
  results: readonly StoredResult[],
  checks: readonly Stored<SelfCheckPayload>[],
): { id: string; day: string; ts: number }[] {
  return [
    ...results.map(({ r, day, ts }) => ({ id: r.g as string, day, ts })),
    ...checks.map(({ day, ts }) => ({ id: 'self-check', day, ts })),
  ].sort((a, b) => a.ts - b.ts);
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
): { key: string; value: number; result: GameResult }[] {
  const best = new Map<string, { value: number; result: GameResult }>();
  for (const { r } of results) {
    if (!r.ok) continue;
    for (const { key, value } of bestEntries(r)) {
      const current = best.get(key);
      if (!current || value > current.value) best.set(key, { value, result: r });
    }
  }
  return [...best.entries()].map(([key, b]) => ({ key, ...b }));
}
