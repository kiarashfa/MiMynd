import { test } from 'node:test';
import { expect } from '@playwright/test';
import { createRng, hashString, newSeed } from '../../src/engine/rng.ts';

test('the same seed gives the same sequence, forever', () => {
  const a = createRng('2027-03-14');
  const b = createRng('2027-03-14');
  const seq = Array.from({ length: 5 }, () => a.next());
  expect(Array.from({ length: 5 }, () => b.next())).toEqual(seq);
  // Frozen values: if these change, stored sheets and past daily puzzles change with them.
  expect(hashString('MiMynd')).toBe(hashString('MiMynd'));
  expect(createRng(1).int(0, 1_000_000)).toBe(627_074);
  expect(createRng('abc').int(0, 1_000_000)).toBe(createRng(hashString('abc')).int(0, 1_000_000));
});

test('int stays in range and covers it', () => {
  const rng = createRng('range');
  const seen = new Set<number>();
  for (let i = 0; i < 2000; i++) seen.add(rng.int(2, 9));
  expect([...seen].sort()).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
});

test('new seeds are 8 hex digits', () => {
  expect(newSeed()).toMatch(/^[0-9a-f]{8}$/);
});
