// Spatial Span: nine blocks in a fixed, irregular layout light up one after another, and the
// player taps them back in the same order (forward) or in reverse (backward). A right answer
// makes the next sequence one block longer; a wrong one gives a second try at the same length,
// and a second miss ends that direction. The span is the longest sequence repeated correctly.

import { createRng } from './rng.ts';

export type Direction = 'f' | 'b';

/** Block centers in percent of the board, irregular so the layout gives no easy pattern. */
export const BLOCKS: readonly { x: number; y: number }[] = [
  { x: 18, y: 16 },
  { x: 54, y: 10 },
  { x: 84, y: 24 },
  { x: 36, y: 38 },
  { x: 70, y: 46 },
  { x: 12, y: 58 },
  { x: 46, y: 70 },
  { x: 84, y: 76 },
  { x: 22, y: 88 },
];

export const MIN_LENGTH = 2;
export const MAX_LENGTH = BLOCKS.length;
export const START: Record<Direction, number> = { f: 3, b: 2 };

/** A sequence of distinct blocks; the same for the same seed, length and try. */
export function sequenceFor(length: number, seed: string, step: number): number[] {
  const rng = createRng(`span:v1:${seed}:${step}`);
  const bag = Array.from({ length: BLOCKS.length }, (_, i) => i);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [bag[i], bag[j]] = [bag[j] as number, bag[i] as number];
  }
  return bag.slice(0, Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, length)));
}

/** The order the player must tap. */
export const expected = (sequence: readonly number[], direction: Direction) =>
  direction === 'f' ? [...sequence] : [...sequence].reverse();

/** Where to start: one below the last span in that direction, never below the usual start. */
export function startLength(direction: Direction, lastSpan?: number): number {
  if (lastSpan === undefined) return START[direction];
  return Math.min(MAX_LENGTH, Math.max(START[direction], lastSpan - 1));
}

export interface SpanState {
  direction: Direction;
  length: number;
  /** Misses at the current length (0 or 1). */
  misses: number;
  /** Longest length repeated correctly so far (0 for none). */
  span: number;
  done: boolean;
  /** Sequences shown so far, for seeding. */
  step: number;
}

export function startState(direction: Direction, lastSpan?: number): SpanState {
  return {
    direction,
    length: startLength(direction, lastSpan),
    misses: 0,
    span: 0,
    done: false,
    step: 0,
  };
}

/** The state after one answer. */
export function advance(state: SpanState, correct: boolean): SpanState {
  const step = state.step + 1;
  if (correct) {
    const span = Math.max(state.span, state.length);
    const done = state.length >= MAX_LENGTH;
    return {
      ...state,
      span,
      length: done ? state.length : state.length + 1,
      misses: 0,
      done,
      step,
    };
  }
  if (state.misses >= 1) {
    // Started above the true span: step down (not below the usual start) before ending.
    if (state.span === 0 && state.length > START[state.direction])
      return { ...state, length: state.length - 1, misses: 0, step };
    return { ...state, misses: 2, done: true, step };
  }
  return { ...state, misses: 1, step };
}

/** True when the taps so far are still on track. */
export function onTrack(target: readonly number[], taps: readonly number[]): boolean {
  return taps.every((t, i) => target[i] === t);
}

/** Light and gap per block, in ms. */
export function blockTiming(pace: 'standard' | 'relaxed') {
  return pace === 'relaxed' ? { on: 1000, off: 450 } : { on: 700, off: 300 };
}
