// Name and Face (Learn): study generated faces with new names, then name each face again. The
// set, the names and the order of the questions all follow from one seed.

import { faceSet, type Face } from './faces.ts';
import { ladderSize } from './ladder.ts';
import { normalize, withinOne } from './recall.ts';
import { createRng } from './rng.ts';

export const SIZES = [4, 5, 6, 8] as const;
export type SetSize = (typeof SIZES)[number];
export const GROW_AT = 0.85;
export const SHRINK_AT = 0.5;
/** Answer choices per question (the right name and others from the same set). */
export const CHOICES = 4;

/** Seconds each face shows while studying before moving on by itself. */
export const studyMs = (pace: 'standard' | 'relaxed') => (pace === 'relaxed' ? 9000 : 6000);

export interface Pair {
  face: Face;
  name: string;
}

export interface Round {
  pairs: Pair[];
  /** Question order: indexes into `pairs`. */
  order: number[];
  /** Name choices per question, in display order. */
  choices: string[][];
}

const nearTwins = (a: string, b: string) => {
  const x = normalize(a);
  const y = normalize(b);
  return x === y || (x.length >= 4 && y.length >= 4 && withinOne(x, y));
};

export function buildRound(
  seed: string,
  size: number,
  pool: { f: readonly string[]; m: readonly string[] },
): Round {
  const faces = faceSet(`nf:${seed}`, size);
  const r = createRng(`nf-round:v1:${seed}`);
  const shuffle = <T>(items: readonly T[]) => {
    const bag = [...items];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = r.int(0, i);
      [bag[i], bag[j]] = [bag[j] as T, bag[i] as T];
    }
    return bag;
  };
  const taken: string[] = [];
  const pairs = faces.map((face) => {
    const options = shuffle(pool[face.pres]).filter((n) => !taken.some((t) => nearTwins(t, n)));
    const name = options[0] ?? (pool[face.pres][0] as string);
    taken.push(name);
    return { face, name };
  });
  const order = shuffle(pairs.map((_, i) => i));
  const choices = order.map((i) => {
    const right = (pairs[i] as Pair).name;
    const others = shuffle(pairs.map((p) => p.name).filter((n) => n !== right)).slice(
      0,
      CHOICES - 1,
    );
    return shuffle([right, ...others]);
  });
  return { pairs, order, choices };
}

/** Recent rounds whose names a new round tries not to reuse. */
export const AVOID_ROUNDS = 3;

/**
 * Of the candidate seeds, the one whose names overlap least with the recent rounds. A round is
 * always rebuilt from its seed alone, so the choice is made by seed, not by steering the names.
 */
export function freshestSeed(
  candidates: readonly string[],
  size: number,
  recent: readonly { seed: string; size: number }[],
  pool: { f: readonly string[]; m: readonly string[] },
): string {
  const used = new Set(
    recent
      .slice(-AVOID_ROUNDS)
      .flatMap((r) => buildRound(r.seed, r.size, pool).pairs.map((p) => p.name)),
  );
  let best = candidates[0] as string;
  let overlap = Infinity;
  for (const seed of candidates) {
    const shared = buildRound(seed, size, pool).pairs.filter((p) => used.has(p.name)).length;
    if (shared < overlap) {
      overlap = shared;
      best = seed;
    }
    if (overlap === 0) break;
  }
  return best;
}

/** True when a typed answer is the name, forgiving case, accents and one wrong letter. */
export function typedMatches(name: string, typed: string): boolean {
  const a = normalize(name);
  const b = normalize(typed);
  if (!b) return false;
  return a === b || (a.length >= 4 && withinOne(a, b));
}

/** The size to offer next, from past rounds (oldest first) as size and names right. */
export function suggestedSize(runs: readonly { size: number; found: number }[]): SetSize {
  return ladderSize(
    SIZES,
    runs.map((r) => ({ size: r.size, score: r.found / r.size })),
    GROW_AT,
    SHRINK_AT,
  );
}
