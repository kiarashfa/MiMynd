// Word recall: picking a list and scoring what was remembered. Spelling is forgiven: case, accents,
// half-spaces and Arabic forms of Persian letters are ignored, and a word of four letters or more may be off by one letter.

import { createRng } from './rng.ts';

export function normalize(word: string): string {
  return (
    word
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      // An Arabic keyboard has its own ye, kaf and he; a stretched letter (tatweel) adds nothing.
      .replace(/[\u064a\u0649]/g, '\u06cc')
      .replace(/\u0643/g, '\u06a9')
      .replace(/[\u0629\u06d5]/g, '\u0647')
      .replace(/[^\p{L}\p{N}]|\u0640/gu, '')
  );
}

/** True when a and b differ by at most one insertion, deletion or substitution. */
export function withinOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export interface RecallScore {
  /** List words remembered (in list spelling). */
  found: string[];
  /** Entries that matched nothing. */
  extra: string[];
}

export function scoreRecall(list: readonly string[], entries: readonly string[]): RecallScore {
  const remaining = new Map(list.map((w) => [normalize(w), w]));
  const found: string[] = [];
  const extra: string[] = [];
  const near: string[] = [];
  for (const entry of entries) {
    const n = normalize(entry);
    if (!n) continue;
    const exact = remaining.get(n);
    if (exact !== undefined) {
      found.push(exact);
      remaining.delete(n);
    } else near.push(n);
  }
  // Near matches only after every exact match, so a typo never takes another word's place.
  for (const n of near) {
    const match =
      n.length >= 4
        ? [...remaining.keys()].find((k) => k.length >= 4 && withinOne(k, n))
        : undefined;
    if (match !== undefined) {
      found.push(remaining.get(match) as string);
      remaining.delete(match);
    } else extra.push(n);
  }
  return { found, extra };
}

/** `count` words from the pool, avoiding `avoid` when the pool allows, the same for the same seed. */
export function pickWords(
  pool: readonly string[],
  count: number,
  seed: string,
  avoid: readonly string[] = [],
): string[] {
  const rng = createRng(`recall:v1:${seed}`);
  const skip = new Set(avoid);
  const fresh = pool.filter((w) => !skip.has(w));
  const source = fresh.length >= count ? fresh : [...pool];
  const bag = [...source];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [bag[i], bag[j]] = [bag[j] as string, bag[i] as string];
  }
  return bag.slice(0, count);
}

/** `entries` with what was just typed: several words at once are split, repeats are dropped. */
export function addWords(entries: readonly string[], typed: string): string[] {
  const out = [...entries];
  const seen = new Set(out.map(normalize));
  for (const word of typed.split(/[\s,;\u060c\u061b]+/)) {
    const key = normalize(word);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(word);
  }
  return out;
}
