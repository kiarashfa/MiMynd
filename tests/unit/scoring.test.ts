import { test } from 'node:test';
import { expect } from '@playwright/test';
import { formatClock, medalFor, summarizeRun, targetsFor } from '../../src/engine/math/scoring.ts';

test('medal targets keep the 1 : 1.5 : 2 ratio and relaxed pace scales them', () => {
  const t = targetsFor('sheet', 'touch');
  expect(t.silver / t.gold).toBeCloseTo(1.5);
  expect(t.bronze / t.gold).toBeCloseTo(2);
  expect(targetsFor('sheet', 'touch', 'relaxed').gold).toBeCloseTo(t.gold * 1.5);
  expect(targetsFor('sheet', 'keyboard').gold).toBeLessThan(t.gold);
});

test('medals follow the targets', () => {
  const t = { gold: 2, silver: 3, bronze: 4 };
  expect(medalFor(1.2, t)).toBe('gold');
  expect(medalFor(2, t)).toBe('gold');
  expect(medalFor(2.5, t)).toBe('silver');
  expect(medalFor(4, t)).toBe('bronze');
  expect(medalFor(4.1, t)).toBeNull();
});

test('a run summary separates accuracy from speed', () => {
  const answers = [
    { wrong: 0, input: 'touch' as const },
    { wrong: 2, input: 'touch' as const },
    { wrong: 0, input: 'keyboard' as const },
    { wrong: 0, input: 'touch' as const },
  ];
  const s = summarizeRun(answers, 10_000, 1);
  expect(s.count).toBe(4);
  expect(s.secondsPerProblem).toBe(2.5);
  expect(s.firstTry).toBe(0.75);
  expect(s.wrong).toBe(2);
  expect(s.input).toBe('touch');
  expect(s.pauses).toBe(1);
  expect(s.valid).toBe(true);
});

test('impossible times are not valid runs', () => {
  expect(summarizeRun([{ wrong: 0, input: 'keyboard' }], 120, 0).valid).toBe(false);
  expect(summarizeRun([], 5000, 0).valid).toBe(false);
});

test('clock format', () => {
  expect(formatClock(68_400)).toBe('1:08');
  expect(formatClock(5_999)).toBe('0:05');
});

test('calibrated targets: a quick adult pace earns gold, a slower steady pace still earns a medal', () => {
  const keyboard = targetsFor('sheet', 'keyboard');
  const touch = targetsFor('cards', 'touch');
  expect(keyboard.gold).toBeCloseTo(1.5);
  expect(touch.gold).toBeCloseTo(1.7);
  // About 2.6 s to the first digit plus entry stays inside bronze on both inputs.
  expect(medalFor(2.8, keyboard)).toBe('bronze');
  expect(medalFor(2.8, touch)).toBe('bronze');
  // Relaxed pace makes that same pace a silver on a keyboard.
  expect(medalFor(2.8, targetsFor('sheet', 'keyboard', 'relaxed'))).toBe('silver');
});
