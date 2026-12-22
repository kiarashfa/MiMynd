// Picture Recall: study a few pictures, then pick them out from a grid where the same number of
// new pictures is mixed in. Difficulty comes from how many pictures there are and how alike the
// new ones are: at the easy levels they come from other groups (a soup among desserts), at the
// hard levels from the same groups (another dessert). Rounds follow from their seed.

import { ladderSize } from './ladder.ts';
import { createRng } from './rng.ts';

export interface Picture {
  id: string;
  title: string;
  group: string;
}

export interface Level {
  /** Pictures to study (the grid shows twice as many). */
  k: number;
  /** New pictures come from the same groups as the studied ones. */
  near: boolean;
}

export const LEVELS: readonly Level[] = [
  { k: 4, near: false },
  { k: 6, near: false },
  { k: 6, near: true },
  { k: 8, near: true },
];
export const LEVEL_NUMBERS = [1, 2, 3, 4] as const;
export type LevelNumber = (typeof LEVEL_NUMBERS)[number];
export const GROW_AT = 0.85;
export const SHRINK_AT = 0.5;

/** Study time per picture, in ms. */
export const studyMsPerPicture = (pace: 'standard' | 'relaxed') =>
  pace === 'relaxed' ? 3750 : 2500;

export interface PictureRound<P extends Picture = Picture> {
  studied: P[];
  /** Studied and new pictures together, in display order. */
  grid: P[];
}

export function buildPictureRound<P extends Picture>(
  pool: readonly P[],
  level: LevelNumber | Level,
  seed: string,
): PictureRound<P> {
  const { k, near } = typeof level === 'number' ? (LEVELS[level - 1] as Level) : level;
  const key = typeof level === 'number' ? level : `${k}${near ? 'n' : 'f'}`;
  const r = createRng(`pictures:v1:${key}:${seed}`);
  const shuffle = <T>(items: readonly T[]) => {
    const bag = [...items];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = r.int(0, i);
      [bag[i], bag[j]] = [bag[j] as T, bag[i] as T];
    }
    return bag;
  };
  const all = shuffle(pool);
  const studied: P[] = [];
  const groups = new Set<string>();
  // Studied pictures: each from a different group while groups last, so the round is varied.
  for (const p of all) {
    if (studied.length >= k) break;
    if (!groups.has(p.group) || groups.size >= new Set(pool.map((x) => x.group)).size) {
      studied.push(p);
      groups.add(p.group);
    }
  }
  for (const p of all) if (studied.length < k && !studied.includes(p)) studied.push(p);
  const rest = all.filter((p) => !studied.includes(p));
  const fresh: P[] = [];
  for (const s of studied) {
    const match = rest.find(
      (p) => !fresh.includes(p) && (near ? p.group === s.group : !groups.has(p.group)),
    );
    if (match) fresh.push(match);
  }
  for (const p of rest) if (fresh.length < k && !fresh.includes(p)) fresh.push(p);
  return { studied, grid: shuffle([...studied, ...fresh]) };
}

export interface PictureScore {
  hits: number;
  falseAlarms: number;
  /** Hits minus false alarms, never below zero. */
  value: number;
}

export function scorePictures(round: PictureRound, picked: Iterable<string>): PictureScore {
  const studied = new Set(round.studied.map((p) => p.id));
  let hits = 0;
  let falseAlarms = 0;
  for (const id of picked) {
    if (studied.has(id)) hits++;
    else falseAlarms++;
  }
  return { hits, falseAlarms, value: Math.max(0, hits - falseAlarms) };
}

/** The level to offer next, from past rounds (oldest first). */
export function suggestedLevel(runs: readonly { level: number; value: number }[]): LevelNumber {
  return ladderSize(
    LEVEL_NUMBERS,
    runs.map((r) => ({ size: r.level, score: r.value / (LEVELS[r.level - 1]?.k ?? 1) })),
    GROW_AT,
    SHRINK_AT,
  );
}

/** Look-alikes can only be left out when some group is not being studied. */
export const canLeaveOutLookAlikes = (pool: readonly Picture[], k: number) =>
  new Set(pool.map((p) => p.group)).size > k;
