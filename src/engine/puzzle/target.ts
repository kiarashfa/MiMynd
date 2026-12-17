// Make the Target: combine small numbers with +, - and x to reach a target. Two numbers combine
// into one; each number is used at most once and not all have to be used. Puzzles are built from
// a known solution, so every one can be solved, and a solver finds a shortest solution for hints.

import { createRng } from '../rng.ts';
import { shuffle } from '../shuffle.ts';

export type Op = '+' | '-' | 'x';
export const OPS: readonly Op[] = ['+', '-', 'x'];

export interface TargetPuzzle {
  numbers: number[];
  target: number;
}

export interface Step {
  a: number;
  op: Op;
  b: number;
  result: number;
}

/** The result of `a op b`, or undefined when it is not allowed (no zero or negative results). */
export function apply(a: number, op: Op, b: number): number | undefined {
  if (op === '+') return a + b;
  if (op === 'x') return a * b;
  return a > b ? a - b : undefined;
}

export function makeTarget(seed: string, hard: boolean): TargetPuzzle {
  const r = createRng(`target:v1:${seed}`);
  const count = hard ? 5 : 4;
  const [low, high] = hard ? [40, 150] : [12, 60];
  for (;;) {
    const numbers = Array.from({ length: count }, () => r.int(1, 10));
    if (hard) numbers[r.int(0, count - 1)] = r.pick([15, 20, 25]);
    // Build a target from a random order of a random subset, at least three numbers.
    const use = Math.min(count, r.int(3, count));
    const order = shuffle(r, numbers).slice(0, use);
    let value = order[0] as number;
    let fine = true;
    for (const n of order.slice(1)) {
      const next = apply(value, r.pick(OPS), n);
      if (next === undefined || next > 400) {
        fine = false;
        break;
      }
      value = next;
    }
    if (!fine || value < low || value > high || numbers.includes(value)) continue;
    // Not reachable in a single step: a target should take at least two.
    const solution = solveTarget({ numbers, target: value });
    if (!solution || solution.length < 2) continue;
    return { numbers, target: value };
  }
}

/** A shortest list of steps that reaches the target, or undefined when there is none. */
export function solveTarget(p: TargetPuzzle): Step[] | undefined {
  for (let depth = 1; depth < p.numbers.length; depth++) {
    const found = search(p.numbers, p.target, depth);
    if (found) return found;
  }
  return undefined;
}

function search(tiles: readonly number[], target: number, depth: number): Step[] | undefined {
  if (depth === 0) return undefined;
  for (let i = 0; i < tiles.length; i++) {
    for (let j = 0; j < tiles.length; j++) {
      if (i === j) continue;
      for (const op of OPS) {
        if (op !== '-' && j < i) continue;
        const a = tiles[i] as number;
        const b = tiles[j] as number;
        const result = apply(a, op, b);
        if (result === undefined) continue;
        const step = { a, op, b, result };
        if (result === target) return [step];
        const rest = tiles.filter((_, k) => k !== i && k !== j);
        const more = search([...rest, result], target, depth - 1);
        if (more) return [step, ...more];
      }
    }
  }
  return undefined;
}

/** Combines tiles i and j; the result takes the place of tile i. */
export function combine(
  tiles: readonly number[],
  i: number,
  op: Op,
  j: number,
): number[] | undefined {
  const result = apply(tiles[i] as number, op, tiles[j] as number);
  if (result === undefined || i === j) return undefined;
  return tiles.flatMap((t, k) => (k === i ? [result] : k === j ? [] : [t]));
}
