// Number Pattern: what comes next? Each puzzle has three sequences of five numbers. A sequence is
// only used when every rule that fits its five numbers agrees on the next one, so there is never
// a second right answer.

import { createRng, type Rng } from '../rng.ts';
import { shuffle } from '../shuffle.ts';

export interface Sequence {
  shown: number[];
  next: number;
  rule: string;
}

const SHOWN = 5;
export const PER_PUZZLE = 3;
const MAX = 400;

type Maker = (r: Rng) => { rule: string; terms: number[] } | undefined;

const take = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i));

const EASY: Maker[] = [
  (r) => {
    const a = r.int(1, 20);
    const d = r.int(2, 9) * (r.next() < 0.2 ? -1 : 1);
    return { rule: 'add', terms: take(SHOWN + 1, (i) => a + d * i + (d < 0 ? 60 : 0)) };
  },
  (r) => {
    const a = r.int(1, 5);
    const k = r.int(2, 3);
    return { rule: 'times', terms: take(SHOWN + 1, (i) => a * k ** i) };
  },
  (r) => {
    const c = r.int(0, 5);
    return { rule: 'squares', terms: take(SHOWN + 1, (i) => (i + 1) ** 2 + c) };
  },
  (r) => {
    const a = r.int(1, 10);
    const x = r.int(1, 6);
    let y = r.int(2, 9);
    if (y === x) y += 1;
    const terms = [a];
    for (let i = 1; i <= SHOWN; i++) terms.push((terms[i - 1] as number) + (i % 2 ? x : y));
    return { rule: 'alternate', terms };
  },
];

const HARD: Maker[] = [
  (r) => {
    const terms = [r.int(1, 5), r.int(2, 8)];
    while (terms.length < SHOWN + 1)
      terms.push((terms.at(-1) as number) + (terms.at(-2) as number));
    return { rule: 'sum-of-two', terms };
  },
  (r) => {
    const a = r.int(1, 10);
    const d = r.int(1, 4);
    const terms = [a];
    for (let i = 1; i <= SHOWN; i++) terms.push((terms[i - 1] as number) + d + i);
    return { rule: 'growing-steps', terms };
  },
  (r) => {
    const a = r.int(1, 9);
    const b = r.int(20, 40);
    const da = r.int(2, 5);
    const db = -r.int(1, 4);
    return {
      rule: 'two-in-one',
      terms: take(SHOWN + 1, (i) => (i % 2 ? b + db * ((i - 1) / 2) : a + da * (i / 2))),
    };
  },
  (r) => {
    const a = r.int(1, 6);
    const k = 2;
    const c = r.int(1, 5);
    const terms = [a];
    for (let i = 1; i <= SHOWN; i++)
      terms.push(i % 2 ? (terms[i - 1] as number) * k : (terms[i - 1] as number) + c);
    return { rule: 'times-then-add', terms };
  },
];

/** Every rule this game knows, as a predictor of the next number from the shown ones. */
function predictions(t: readonly number[]): number[] {
  const out: number[] = [];
  const n = t.length;
  const diffs = t.slice(1).map((v, i) => v - (t[i] as number));
  const last = t[n - 1] as number;
  if (diffs.every((d) => d === diffs[0])) out.push(last + (diffs[0] as number));
  if (t.every((v) => v !== 0)) {
    const ratios = t.slice(1).map((v, i) => v / (t[i] as number));
    if (ratios.every((q) => q === ratios[0]) && Number.isInteger(last * (ratios[0] as number)))
      out.push(last * (ratios[0] as number));
  }
  const second = diffs.slice(1).map((v, i) => v - (diffs[i] as number));
  if (second.every((d) => d === second[0]))
    out.push(last + (diffs.at(-1) as number) + (second[0] as number));
  if (diffs.every((d, i) => d === diffs[i % 2])) out.push(last + (diffs[(n - 1) % 2] as number));
  if (t.slice(2).every((v, i) => v === (t[i] as number) + (t[i + 1] as number)))
    out.push(last + (t[n - 2] as number));
  const evens = t.filter((_, i) => i % 2 === 0);
  const odds = t.filter((_, i) => i % 2 === 1);
  const step = (s: number[]) => s.slice(1).map((v, i) => v - (s[i] as number));
  const ev = step(evens);
  const od = step(odds);
  if (ev.every((d) => d === ev[0]) && od.every((d) => d === od[0])) {
    const pool = n % 2 === 0 ? evens : odds;
    const d = (n % 2 === 0 ? ev : od)[0] as number;
    out.push((pool.at(-1) as number) + d);
  }
  // Alternating "times k" and "add c" (the operation after the last shown one).
  for (const k of [2, 3]) {
    const adds = t.slice(1).map((v, i) => (i % 2 === 0 ? v === (t[i] as number) * k : true));
    const cs = t.slice(1).flatMap((v, i) => (i % 2 === 1 ? [v - (t[i] as number)] : []));
    if (adds.every(Boolean) && cs.length && cs.every((c) => c === cs[0]))
      out.push((n - 1) % 2 === 0 ? last * k : last + (cs[0] as number));
  }
  return out;
}

/** True when at least one rule fits and every fitting rule agrees on the next number. */
export function unambiguous(shown: readonly number[], next: number): boolean {
  const p = predictions(shown);
  return p.length > 0 && p.every((v) => v === next);
}

export function makePattern(seed: string, hard: boolean): Sequence[] {
  const r = createRng(`pattern:v1:${seed}`);
  const makers = hard ? HARD : EASY;
  const rules = new Set<string>();
  const out: Sequence[] = [];
  for (let tries = 0; out.length < PER_PUZZLE; tries++) {
    const made = r.pick(makers)(r);
    if (!made) continue;
    const { rule, terms } = made;
    // Prefer three different rules; allow a repeat only after many tries.
    if (rules.has(rule) && tries < 200) continue;
    const shown = terms.slice(0, SHOWN);
    const next = terms[SHOWN] as number;
    if (terms.some((v) => v <= 0 || v > MAX)) continue;
    if (!unambiguous(shown, next)) continue;
    rules.add(rule);
    out.push({ shown, next, rule });
  }
  return out;
}

// Rows for paper. A print holds up to a hundred, so two of the easy rules get a wider range here;
// the makers above stay as they are, because past daily puzzles depend on them.
const PAPER_EASY: Maker[] = [
  EASY[0] as Maker,
  EASY[3] as Maker,
  (r) => {
    const c = r.int(0, 40);
    return { rule: 'squares', terms: take(SHOWN + 1, (i) => (i + 1) ** 2 + c) };
  },
  (r) => {
    const a = r.int(1, 12);
    return { rule: 'times', terms: take(SHOWN + 1, (i) => a * 2 ** i) };
  },
];
const PAPER_HARD: Maker[] = [
  HARD[2] as Maker,
  HARD[1] as Maker,
  HARD[0] as Maker,
  HARD[3] as Maker,
];

/** `count` different rows for a paper sheet, every rule about equally often, in mixed order. */
export function makeRows(seed: string, hard: boolean, count: number): Sequence[] {
  const r = createRng(`rows:v1:${seed}`);
  const makers = hard ? PAPER_HARD : PAPER_EASY;
  const seen = new Set<string>();
  const out: Sequence[] = [];
  while (out.length < count) {
    const made = (makers[out.length % makers.length] as Maker)(r);
    if (!made) continue;
    const shown = made.terms.slice(0, SHOWN);
    const next = made.terms[SHOWN] as number;
    if (made.terms.some((v) => v <= 0 || v > MAX) || !unambiguous(shown, next)) continue;
    if (seen.has(shown.join())) continue;
    seen.add(shown.join());
    out.push({ shown, next, rule: made.rule });
  }
  return shuffle(r, out);
}
