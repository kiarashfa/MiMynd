// Rule Switch: a number or a color word appears with a question, and the question changes at
// moments nobody can predict. The answer is always No or Yes. On an "opposite" question the wrong
// answer is the one to give. What is measured is the answer right after the rule changed, beside
// the answer when it stayed the same.
//
// Levels add one new thing at a time and never harder numbers, so times stay comparable:
// 1 two rules, 2 every rule, 3 some opposite questions, 4 half of them opposite.

import { ladderSize } from './ladder.ts';
import { createRng, type Rng } from './rng.ts';
import { shuffle } from './shuffle.ts';

export type Rule = 'bigger' | 'smaller' | 'even' | 'odd' | 'ink' | 'word' | 'match';
export type Material = 'num' | 'color' | 'both';
/** Questions as the options group them. */
export type NumberKind = 'size' | 'parity';
export type ColorKind = 'part' | 'match';

export const MATERIALS = ['num', 'color', 'both'] as const;
export const LEVELS = [1, 2, 3, 4] as const;
export type SwitchLevel = (typeof LEVELS)[number];
export const QUESTIONS = 32;
export const QUICK_QUESTIONS = 16;
/** Never more than this many questions in a row with one rule. */
export const MAX_RUN = 3;
/** Numbers shown, and the numbers they are compared with. */
export const NUMBERS = [1, 9] as const;
export const LIMITS = [2, 8] as const;
export const MAX_AWAY = 5;
export const GROW_AT = 0.9;
export const SHRINK_AT = 0.75;

/** Share of opposite questions at each level, in percent. */
export const OPPOSITE: Record<SwitchLevel, number> = { 1: 0, 2: 0, 3: 30, 4: 50 };

const RULES_OF: Record<NumberKind | ColorKind, Rule[]> = {
  size: ['bigger', 'smaller'],
  parity: ['even', 'odd'],
  part: ['ink', 'word'],
  match: ['match'],
};

export const numberKinds = (level: SwitchLevel): NumberKind[] =>
  level === 1 ? ['size'] : ['size', 'parity'];
export const colorKinds = (level: SwitchLevel): ColorKind[] =>
  level === 1 ? ['part'] : ['part', 'match'];

/** Colors go by position, because the fourth one is black on a light card and yellow on a dark one. */
export const COLORS = 4;
/** Inks for a dark card: at least 4.5:1 on it, and apart for the common forms of color blindness. */
export const DARK_INK = ['#ff4242', '#3da2f5', '#70e1a8', '#fff238'] as const;

/** What stands on the card: a number (with the one to compare it with), or a word in an ink. */
export interface Card {
  n?: number;
  limit?: number;
  word?: number;
  ink?: number;
  /** The color the question asks about. */
  asked?: number;
}

export interface Trial extends Card {
  rule: Rule;
  opposite: boolean;
  /** The rule differs from the question before. */
  change: boolean;
  /** The button to press: Yes or No, with opposite already applied. */
  yes: boolean;
}

export const isColorRule = (rule: Rule): boolean =>
  rule === 'ink' || rule === 'word' || rule === 'match';

/** Whether the plain answer to the question is yes. */
export function holds(rule: Rule, c: Card): boolean {
  switch (rule) {
    case 'bigger':
      return (c.n as number) > (c.limit as number);
    case 'smaller':
      return (c.n as number) < (c.limit as number);
    case 'even':
      return (c.n as number) % 2 === 0;
    case 'odd':
      return (c.n as number) % 2 === 1;
    case 'ink':
      return c.ink === c.asked;
    case 'word':
      return c.word === c.asked;
    case 'match':
      return c.word === c.ink;
  }
}

/** Shares `count` questions among the rules as evenly as possible. */
function spread(r: Rng, rules: readonly Rule[], count: number): [Rule, number][] {
  return shuffle(r, rules).map((rule, i) => [
    rule,
    Math.floor(count / rules.length) + (i < count % rules.length ? 1 : 0),
  ]);
}

/**
 * Puts the rules in order so that the rule changes at exactly half of the questions. Pure chance
 * would leave some rounds with hardly any question where the rule stayed, and nothing to compare.
 * Each rule's questions are cut into runs of 1 to 3, and two runs of one rule never touch.
 */
function arrange(r: Rng, counts: readonly [Rule, number][], total: number): Rule[] {
  const only = counts[0] as [Rule, number];
  if (counts.length === 1) return Array<Rule>(total).fill(only[0]);
  for (;;) {
    const runs = new Map(counts.map(([rule, n]) => [rule, Math.ceil(n / MAX_RUN)]));
    const sum = () => [...runs.values()].reduce((s, n) => s + n, 0);
    while (sum() < total / 2 + 1) {
      // One more run for the rule whose runs are longest, ties at random.
      const longest = shuffle(r, counts).reduce((a, b) =>
        b[1] / (runs.get(b[0]) as number) > a[1] / (runs.get(a[0]) as number) ? b : a,
      );
      runs.set(longest[0], (runs.get(longest[0]) as number) + 1);
    }
    const pool = counts.map(([rule, n]) => {
      const sizes = Array<number>(runs.get(rule) as number).fill(1);
      for (let left = n - sizes.length; left > 0;) {
        const i = r.int(0, sizes.length - 1);
        if ((sizes[i] as number) >= MAX_RUN) continue;
        sizes[i] = (sizes[i] as number) + 1;
        left -= 1;
      }
      return { rule, sizes };
    });
    const out: Rule[] = [];
    let last: Rule | undefined;
    for (let left = sum(); left > 0; left--) {
      const open = pool.filter((p) => p.sizes.length && p.rule !== last);
      if (!open.length) break;
      // A rule with more than half of what is left has to come now.
      const must = open.find((p) => p.sizes.length * 2 > left);
      const next = must ?? r.pick(open.flatMap((p) => p.sizes.map(() => p)));
      out.push(...Array<Rule>(next.sizes.pop() as number).fill(next.rule));
      last = next.rule;
    }
    if (out.length === total) return out;
  }
}

function numberCard(r: Rng, rule: Rule, truth: boolean, last: number | undefined): Card {
  const fair: Card[] = [];
  for (let n = NUMBERS[0]; n <= NUMBERS[1]; n++) {
    if (n === last) continue;
    if (rule === 'even' || rule === 'odd') {
      if (holds(rule, { n }) === truth) fair.push({ n });
      continue;
    }
    for (let limit = LIMITS[0] as number; limit <= LIMITS[1]; limit++) {
      if (limit === n || Math.abs(limit - n) > MAX_AWAY) continue;
      if (holds(rule, { n, limit }) === truth) fair.push({ n, limit });
    }
  }
  return r.pick(fair);
}

function colorCard(r: Rng, rule: Rule, truth: boolean, differ: boolean): Card {
  const other = (c: number) => (c + r.int(1, COLORS - 1)) % COLORS;
  const ink = r.int(0, COLORS - 1);
  const word = differ ? other(ink) : ink;
  if (rule === 'match') return { word, ink };
  const own = rule === 'ink' ? ink : word;
  const rest = rule === 'ink' ? word : ink;
  // A "no" about a word that does not match its ink asks for the color of the other part: that is
  // where reading gets in the way of seeing.
  return { word, ink, asked: truth ? own : rest !== own ? rest : other(own) };
}

export interface RoundOptions {
  material: Material;
  level: SwitchLevel;
  count?: number;
  /** Set by hand; otherwise the level decides. */
  numbers?: readonly NumberKind[];
  colors?: readonly ColorKind[];
  /** Opposite questions, in percent. */
  opposite?: number;
}

export function makeRound(seed: string, options: RoundOptions): Trial[] {
  const { material, level, count = QUESTIONS } = options;
  const r = createRng(`ruleswitch:v1:${material}:${level}:${seed}`);
  const rulesOf = (kinds: readonly (NumberKind | ColorKind)[]) => kinds.flatMap((k) => RULES_OF[k]);
  const numbers = rulesOf(options.numbers ?? numberKinds(level));
  const colors = rulesOf(options.colors ?? colorKinds(level));
  const counts =
    material === 'num'
      ? spread(r, numbers, count)
      : material === 'color'
        ? spread(r, colors, count)
        : [...spread(r, numbers, count / 2), ...spread(r, colors, count / 2)];
  const order = arrange(r, counts, count);

  const flags = (size: number, on: number) =>
    shuffle(
      r,
      Array.from({ length: size }, (_, i) => i < on),
    );
  const marked = Math.round((count * (options.opposite ?? OPPOSITE[level])) / 100);
  // The first question is a plain one, unless all of them are opposite.
  const opposite = marked >= count ? flags(count, count) : [false, ...flags(count - 1, marked)];
  // Half of the presses are Yes, counted after opposite is applied.
  const presses = flags(count, count / 2);
  const parts = order.filter((rule) => rule === 'ink' || rule === 'word').length;
  const differ = flags(parts, Math.round((parts * 2) / 3));

  let lastNumber: number | undefined;
  let lastWord = '';
  return order.map((rule, i) => {
    const yes = presses[i] as boolean;
    const truth = yes !== opposite[i];
    let card: Card;
    if (isColorRule(rule)) {
      const apart = rule === 'match' ? !truth : (differ.pop() as boolean);
      do card = colorCard(r, rule, truth, apart);
      while (`${card.word}:${card.ink}` === lastWord);
      lastWord = `${card.word}:${card.ink}`;
    } else {
      card = numberCard(r, rule, truth, lastNumber);
      lastNumber = card.n;
    }
    return {
      ...card,
      rule,
      opposite: opposite[i] as boolean,
      change: i > 0 && order[i - 1] !== rule,
      yes,
    };
  });
}

export interface Answer {
  yes: boolean;
  ms: number;
}

export interface SwitchScore {
  /** Share of right answers, 0 to 1. */
  accuracy: number;
  /** Median time of right answers, ms: right after a change, with the rule unchanged, and all. */
  changeMs?: number;
  sameMs?: number;
  allMs: number;
}

function median(values: readonly number[]): number | undefined {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? (sorted[mid] as number)
    : Math.round(((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2);
}

export function scoreRound(trials: readonly Trial[], answers: readonly Answer[]): SwitchScore {
  const right = answers.flatMap((a, i) => {
    const trial = trials[i];
    return trial && a.yes === trial.yes ? [{ ms: a.ms, change: trial.change, first: i === 0 }] : [];
  });
  const changeMs = median(right.filter((x) => x.change).map((x) => x.ms));
  // The first question has nothing before it, so it counts for neither.
  const sameMs = median(right.filter((x) => !x.change && !x.first).map((x) => x.ms));
  return {
    accuracy: trials.length ? right.length / trials.length : 0,
    ...(changeMs !== undefined ? { changeMs } : {}),
    ...(sameMs !== undefined ? { sameMs } : {}),
    allMs: median(right.map((x) => x.ms)) ?? 0,
  };
}

/** The level to offer next, from past rounds with the same material (oldest first). */
export function suggestedLevel(runs: readonly { level: number; accuracy: number }[]): SwitchLevel {
  return ladderSize(
    LEVELS,
    runs.map((r) => ({ size: r.level, score: r.accuracy })),
    GROW_AT,
    SHRINK_AT,
  );
}
