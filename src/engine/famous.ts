// Name and Face with famous faces: see a well-known actor and bring up their name. Rounds come
// from a fame tier (1 = best known), the wrong choices are other actors of the same gender and,
// where possible, the same era, and a person seen in the last rounds is avoided.

import { ladderSize } from './ladder.ts';
import { normalize, withinOne } from './recall.ts';
import { createRng } from './rng.ts';

export interface Person {
  id: number;
  name: string;
  gender: 'f' | 'm';
  path: string;
  tier: 1 | 2 | 3;
  era: 'classic' | 'modern' | 'recent';
  /** Belongs to the actors one language adds to the common list. */
  own?: true;
}

export const ROUND_SIZE = 6;
export const QUICK_SIZE = 4;
export const TIERS = [1, 2, 3] as const;
export type Tier = (typeof TIERS)[number];
export const GROW_AT = 0.8;
export const SHRINK_AT = 0.4;
/** TMDB's terms allow keeping its data for at most six months. */
export const MAX_AGE_DAYS = 180;

export function isFresh(fetched: string, now: Date): boolean {
  const age = (now.getTime() - new Date(`${fetched}T00:00:00Z`).getTime()) / 86_400_000;
  return age >= 0 && age <= MAX_AGE_DAYS;
}

export interface FamousRound {
  people: Person[];
  choices: string[][];
}

export function buildFamousRound(
  all: readonly Person[],
  tier: Tier,
  size: number,
  seed: string,
  avoid: ReadonlySet<number> = new Set(),
  era?: Person['era'],
): FamousRound {
  const r = createRng(`famous:v1:${tier}:${seed}`);
  const shuffle = <T>(items: readonly T[]) => {
    const bag = [...items];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = r.int(0, i);
      [bag[i], bag[j]] = [bag[j] as T, bag[i] as T];
    }
    return bag;
  };
  // An era narrows who is asked about, not the wrong names offered beside them. Where too few people
  // are left, the era counts more than the tier.
  const inEra = all.filter((p) => !era || p.era === era);
  const exact = inEra.filter((p) => p.tier === tier);
  const inTier = exact.length >= size ? exact : inEra;
  const fresh = inTier.filter((p) => !avoid.has(p.id));
  const source = fresh.length >= size ? fresh : inTier;
  // Alternate women and men where the tier allows, so the round is varied.
  const women = shuffle(source.filter((p) => p.gender === 'f'));
  const men = shuffle(source.filter((p) => p.gender === 'm'));
  const people: Person[] = [];
  while (people.length < size && (women.length || men.length)) {
    const next = (people.length % 2 ? women : men).shift() ?? (women.shift() || men.shift());
    if (next) people.push(next);
  }
  // Wrong choices: same gender, the same era first, from this tier or a better-known one, so the
  // right name never stands out by being the only famous one. A language's own actors are only mixed
  // with each other: one Iranian name among three from Hollywood would give itself away.
  const choices = people.map((p) => {
    const pool = all.filter(
      (o) => o.id !== p.id && o.gender === p.gender && o.own === p.own && o.tier <= tier,
    );
    const sameEra = shuffle(pool.filter((o) => o.era === p.era));
    const others = shuffle(pool.filter((o) => o.era !== p.era));
    const wrong = [...sameEra, ...others].slice(0, 3).map((o) => o.name);
    return shuffle([p.name, ...wrong]);
  });
  return { people, choices };
}

const SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'جونیور', 'سینیور']);

/** A typed name counts when it is the full name, or the family name, with one letter forgiven. */
export function typedName(name: string, typed: string): boolean {
  const t = normalize(typed);
  if (!t) return false;
  const words = name
    .split(/\s+/)
    .map(normalize)
    .filter((w) => w && !SUFFIXES.has(w));
  const candidates = [words.join(''), words.at(-1) ?? '', `${words[0] ?? ''}${words.at(-1) ?? ''}`];
  return candidates.some((c) => c && (c === t || (c.length >= 4 && withinOne(c, t))));
}

/** The tier to offer next, from past rounds (oldest first) as tier, right answers and faces. */
export function suggestedTier(
  runs: readonly { tier: number; found: number; size: number }[],
): Tier {
  return ladderSize(
    TIERS,
    runs.map((r) => ({ size: r.tier, score: r.found / r.size })),
    GROW_AT,
    SHRINK_AT,
  );
}
