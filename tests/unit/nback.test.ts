import { test } from 'node:test';
import { expect } from '@playwright/test';
import {
  CELLS,
  effectiveLevel,
  generateRound,
  inverseNormal,
  LURES,
  MAX_LEVEL,
  MIN_LEVEL,
  nextLevel,
  QUICK_SCORED_TRIALS,
  SCORED_TRIALS,
  scoreRound,
  TARGETS,
} from '../../src/engine/nback.ts';

test('every round has exactly the planned targets, and no other trial matches n back', () => {
  for (let level = MIN_LEVEL; level <= MAX_LEVEL; level++) {
    for (let s = 0; s < 200; s++) {
      const round = generateRound(level, `seed-${s}`);
      expect(round.cells).toHaveLength(level + SCORED_TRIALS);
      expect(round.targets).toHaveLength(TARGETS);
      const matches = round.cells
        .map((c, i) => (i >= level && c === round.cells[i - level] ? i : -1))
        .filter((i) => i >= 0);
      expect(matches).toEqual(round.targets);
      expect(round.cells.every((c) => c >= 0 && c < CELLS)).toBe(true);
    }
  }
});

test('rounds carry near misses and are the same for the same seed', () => {
  let lures = 0;
  for (let s = 0; s < 100; s++) {
    const round = generateRound(2, `lure-${s}`);
    const targets = new Set(round.targets);
    for (let i = 2; i < round.cells.length; i++) {
      if (targets.has(i)) continue;
      if (round.cells[i] === round.cells[i - 1] || round.cells[i] === round.cells[i - 3]) lures++;
    }
  }
  expect(lures / 100).toBeGreaterThanOrEqual(LURES);
  expect(generateRound(3, 'same')).toEqual(generateRound(3, 'same'));
  expect(generateRound(3, 'same')).not.toEqual(generateRound(3, 'other'));
});

test('a quick round is shorter and keeps the same share of targets', () => {
  const round = generateRound(1, 'quick', QUICK_SCORED_TRIALS);
  expect(round.cells).toHaveLength(1 + QUICK_SCORED_TRIALS);
  expect(round.targets.length).toBe(Math.round((TARGETS * QUICK_SCORED_TRIALS) / SCORED_TRIALS));
});

test('scoring counts hits, misses, false alarms and ignores the first n trials', () => {
  const round = generateRound(2, 'score');
  const perfect = scoreRound(round, round.targets);
  expect(perfect).toMatchObject({ hits: TARGETS, misses: 0, falseAlarms: 0, accuracy: 1 });
  expect(perfect.dPrime).toBeGreaterThan(2.5);

  const nonTarget = round.cells.findIndex((_, i) => i >= 2 && !round.targets.includes(i));
  const mixed = scoreRound(round, [...round.targets.slice(1), nonTarget, 0, 1]);
  expect(mixed).toMatchObject({ hits: TARGETS - 1, misses: 1, falseAlarms: 1 });
  expect(mixed.accuracy).toBeCloseTo((SCORED_TRIALS - 2) / SCORED_TRIALS);

  const silent = scoreRound(round, []);
  expect(silent.dPrime).toBeCloseTo(inverseNormal(0.5 / 7) - inverseNormal(0.5 / 15), 6);
});

test('the level moves on errors and stays between 1 and 4', () => {
  expect(nextLevel(2, { misses: 1, falseAlarms: 1 })).toBe(3);
  expect(nextLevel(2, { misses: 2, falseAlarms: 2 })).toBe(2);
  expect(nextLevel(2, { misses: 4, falseAlarms: 2 })).toBe(1);
  expect(nextLevel(4, { misses: 0, falseAlarms: 0 })).toBe(4);
  expect(nextLevel(1, { misses: 6, falseAlarms: 6 })).toBe(1);
  // A quick round of 12 scored trials: up at 1 error, down at 4.
  expect(nextLevel(2, { misses: 1, falseAlarms: 0 }, QUICK_SCORED_TRIALS)).toBe(3);
  expect(nextLevel(2, { misses: 2, falseAlarms: 0 }, QUICK_SCORED_TRIALS)).toBe(2);
  expect(nextLevel(2, { misses: 2, falseAlarms: 2 }, QUICK_SCORED_TRIALS)).toBe(1);
});

test('the effective level compares rounds across levels', () => {
  expect(effectiveLevel(2, 1)).toBe(2.5);
  expect(effectiveLevel(2, 0.75)).toBe(2);
  expect(effectiveLevel(2, 0.5)).toBe(1.5);
  expect(effectiveLevel(1, 0)).toBe(0.5);
});

test('the inverse normal matches known values', () => {
  expect(inverseNormal(0.5)).toBeCloseTo(0, 6);
  expect(inverseNormal(0.975)).toBeCloseTo(1.959964, 4);
  expect(inverseNormal(0.01)).toBeCloseTo(-2.326348, 4);
});
