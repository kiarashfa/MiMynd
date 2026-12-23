import { test } from 'node:test';
import { expect } from '@playwright/test';
import { nextGoal, nextLevel, type PastRun } from '../../src/engine/math/adaptive.ts';

const silver = () => 3;
const run = (level: number, spp: number, firstTry: number, valid = true): PastRun => ({
  level,
  spp,
  firstTry,
  activeMs: spp * 20_000,
  valid,
});

test('starts at level 1', () => {
  expect(nextLevel([], silver)).toBe(1);
});

test('steps up after three steady, quick runs at the same level', () => {
  expect(nextLevel([run(1, 2.5, 1), run(1, 2.8, 0.95)], silver)).toBe(1);
  expect(nextLevel([run(1, 2.5, 1), run(1, 2.8, 0.95), run(1, 2.9, 0.9)], silver)).toBe(2);
  // Slow or inaccurate runs keep the level.
  expect(nextLevel([run(1, 3.5, 1), run(1, 3.6, 1), run(1, 3.4, 1)], silver)).toBe(1);
  expect(nextLevel([run(1, 2, 1), run(1, 2, 0.8), run(1, 2, 1)], silver)).toBe(1);
  // Runs at an older level do not count toward the new one.
  expect(nextLevel([run(1, 2, 1), run(1, 2, 1), run(2, 2, 1)], silver)).toBe(2);
});

test('steps down after two inaccurate runs, never below 1 or above 5', () => {
  expect(nextLevel([run(3, 2, 0.6), run(3, 2, 0.65)], silver)).toBe(2);
  expect(nextLevel([run(1, 2, 0.5), run(1, 2, 0.5)], silver)).toBe(1);
  expect(nextLevel([run(5, 1, 1), run(5, 1, 1), run(5, 1, 1)], silver)).toBe(5);
});

test('invalid runs are ignored', () => {
  expect(nextLevel([run(1, 2, 1), run(1, 2, 1), run(1, 0.1, 1, false), run(1, 2, 1)], silver)).toBe(
    2,
  );
});

test('the next goal is a small step toward, never past, the best', () => {
  expect(nextGoal([])).toBeUndefined();
  expect(nextGoal([run(1, 3, 1)])).toBe(60_000);
  const runs = [run(1, 2, 1), run(1, 3, 1), run(1, 3.2, 1), run(1, 3.1, 1)];
  expect(nextGoal(runs)).toBe(Math.round(62_000 * 0.97));
  expect(nextGoal([run(1, 3, 1), run(1, 3, 1), run(1, 3, 1)])).toBe(60_000);
});
