import { test } from 'node:test';
import { expect } from '@playwright/test';
import {
  advance,
  BLOCKS,
  expected,
  MAX_LENGTH,
  onTrack,
  sequenceFor,
  startLength,
  startState,
} from '../../src/engine/span.ts';

test('sequences use distinct blocks and repeat for the same seed and step', () => {
  for (let length = 2; length <= MAX_LENGTH; length++) {
    const seq = sequenceFor(length, 'abc', length);
    expect(seq).toHaveLength(length);
    expect(new Set(seq).size).toBe(length);
    expect(seq.every((b) => b >= 0 && b < BLOCKS.length)).toBe(true);
  }
  expect(sequenceFor(5, 'abc', 1)).toEqual(sequenceFor(5, 'abc', 1));
  expect(sequenceFor(5, 'abc', 1)).not.toEqual(sequenceFor(5, 'abc', 2));
});

test('backward means the reverse order', () => {
  expect(expected([3, 1, 4], 'f')).toEqual([3, 1, 4]);
  expect(expected([3, 1, 4], 'b')).toEqual([4, 1, 3]);
  expect(onTrack([4, 1, 3], [4, 1])).toBe(true);
  expect(onTrack([4, 1, 3], [4, 3])).toBe(false);
});

test('a run grows on success, gives a second try, and ends after two misses', () => {
  let s = startState('f');
  expect(s.length).toBe(3);
  s = advance(s, true);
  s = advance(s, true);
  expect(s).toMatchObject({ length: 5, span: 4, done: false });
  s = advance(s, false);
  expect(s).toMatchObject({ length: 5, misses: 1, done: false });
  s = advance(s, true);
  expect(s).toMatchObject({ length: 6, span: 5, misses: 0 });
  s = advance(s, false);
  s = advance(s, false);
  expect(s).toMatchObject({ span: 5, done: true });
});

test('a run that starts too high steps down before it ends', () => {
  let s = startState('b', 6);
  expect(s.length).toBe(5);
  s = advance(advance(s, false), false);
  expect(s).toMatchObject({ length: 4, done: false, span: 0 });
  s = advance(s, true);
  expect(s.span).toBe(4);
});

test('the start follows the last span and the full board ends the run', () => {
  expect(startLength('f')).toBe(3);
  expect(startLength('b')).toBe(2);
  expect(startLength('f', 7)).toBe(6);
  expect(startLength('f', 2)).toBe(3);
  let s = startState('f', MAX_LENGTH + 1);
  s = advance(s, true);
  s = advance(s, true);
  expect(s).toMatchObject({ span: MAX_LENGTH, done: true });
});
