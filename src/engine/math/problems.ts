// Speed Math problems. Difficulty grows by mix, never by arithmetic size: every level stays with
// single digits and small two-digit numbers, because quick, simple calculation is the point.

import { createRng, type Rng } from '../rng.ts';

export type Op = '+' | '-' | 'x' | '/';

export interface Problem {
  a: number;
  b: number;
  op: Op;
  answer: number;
}

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 5;

/** Operations per level. Level 4 adds teens to + and -, level 5 adds exact division. */
export const LEVEL_OPS: Record<number, Op[]> = {
  1: ['+'],
  2: ['+', '-'],
  3: ['+', '-', 'x'],
  4: ['+', '-', 'x'],
  5: ['+', '-', 'x', '/'],
};

export function clampLevel(level: number): number {
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.round(level)));
}

function makeProblem(op: Op, mayUseTeens: boolean, rng: Rng): Problem {
  const teens = mayUseTeens && rng.next() < 0.5;
  switch (op) {
    case '+': {
      const a = teens ? rng.int(10, 20) : rng.int(1, 9);
      const b = rng.int(1, 9);
      return { a, b, op, answer: a + b };
    }
    case '-': {
      const b = rng.int(1, 9);
      const answer = teens ? rng.int(5, 11) : rng.int(1, 9);
      return { a: b + answer, b, op, answer };
    }
    case 'x': {
      const a = rng.int(2, 9);
      const b = rng.int(2, 9);
      return { a, b, op, answer: a * b };
    }
    case '/': {
      const b = rng.int(2, 9);
      const answer = rng.int(2, 9);
      return { a: b * answer, b, op, answer };
    }
  }
}

const key = (p: Problem) => `${p.a}${p.op}${p.b}`;

/** A mix picked by hand, for a practice round. */
export interface Mix {
  ops: Op[];
  teens: boolean;
}

/** A sheet of `count` problems for `level` (or for a hand-picked mix), the same for the same seed. */
export function generateSheet(level: number, count: number, seed: string, mix?: Mix): Problem[] {
  const lvl = clampLevel(level);
  const ops = mix?.ops.length ? mix.ops : (LEVEL_OPS[lvl] ?? ['+']);
  const teens = mix ? mix.teens : lvl >= 4;
  const rng = createRng(`speed-math:v1:${lvl}:${seed}`);
  const seen = new Set<string>();
  const sheet: Problem[] = [];
  for (let i = 0; i < count; i++) {
    // Each operation in turn first, then at random, so every sheet shows the whole mix.
    const op = i < ops.length ? (ops[i] as Op) : rng.pick(ops);
    let problem = makeProblem(op, teens, rng);
    for (let tries = 0; tries < 12 && seen.has(key(problem)); tries++)
      problem = makeProblem(op, teens, rng);
    seen.add(key(problem));
    sheet.push(problem);
  }
  // Shuffle so the first problems are not always in operation order.
  for (let i = sheet.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [sheet[i], sheet[j]] = [sheet[j] as Problem, sheet[i] as Problem];
  }
  return sheet;
}

/** Digits needed for the answer, so input can be checked as soon as it is complete. */
export function answerLength(problem: Problem): number {
  return String(problem.answer).length;
}
