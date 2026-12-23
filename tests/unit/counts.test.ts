// Which runs count: a run with nothing answered, everything tapped or rushed through does not.

import { test } from 'node:test';
import { expect } from '@playwright/test';
import {
  nBackCounts,
  recallCounts,
  searchCounts,
  spanCounts,
  stroopCounts,
  trailCounts,
} from '../../src/engine/counts.ts';
import { scoreGoNoGo, type Trial } from '../../src/engine/gonogo.ts';
import { addWords } from '../../src/engine/recall.ts';
import { solvedOnTheDay } from '../../src/engine/puzzle/streak.ts';

test('N-Back: idle and press-everything rounds do not count, a weak one does', () => {
  const round = (hits: number, falseAlarms: number) => ({
    hits,
    misses: 6 - hits,
    falseAlarms,
    correctRejections: 14 - falseAlarms,
  });
  expect(nBackCounts(round(0, 0))).toBe(false);
  expect(nBackCounts(round(6, 14))).toBe(false);
  expect(nBackCounts(round(2, 4))).toBe(true);
});

test('Go / No-Go: pressing on every shape does not count', () => {
  const trials = Array.from({ length: 40 }, (_, i) => ({ go: i % 4 !== 3 })) as Trial[];
  const every = new Map(trials.map((_, i) => [i, 300]));
  const onlyRound = new Map(trials.flatMap((t, i) => (t.go ? [[i, 300] as const] : [])));
  expect(scoreGoNoGo(trials, every).valid).toBe(false);
  expect(scoreGoNoGo(trials, onlyRound).valid).toBe(true);
});

test('recall, span, trail, search and self-check floors', () => {
  expect(recallCounts(0)).toBe(false);
  expect(recallCounts(1)).toBe(true);
  expect(spanCounts(0, 0)).toBe(false);
  expect(spanCounts(0, 2)).toBe(true);
  expect(trailCounts([{ ms: 3000, errors: 1, nodes: 15 }])).toBe(true);
  expect(trailCounts([{ ms: 200, errors: 0, nodes: 15 }])).toBe(false);
  expect(trailCounts([{ ms: 30_000, errors: 40, nodes: 15 }])).toBe(false);
  expect(searchCounts(0)).toBe(false);
  expect(searchCounts(0.5)).toBe(true);
  expect(stroopCounts(400, 24)).toBe(false);
  expect(stroopCounts(12_000, 24)).toBe(true);
});

test('several words typed at once are split and repeats are dropped', () => {
  expect(addWords(['canyon'], 'bench, Canyon  river')).toEqual(['canyon', 'bench', 'river']);
  expect(addWords([], '  ')).toEqual([]);
});

test('the puzzle run skips a solve with more than three hints and keeps one past midnight', () => {
  const day = '2027-01-04';
  const solve = { day, d: day, ok: true };
  expect(solvedOnTheDay([{ ...solve, h: 3 }])).toEqual([day]);
  expect(solvedOnTheDay([{ ...solve, h: 4 }])).toEqual([]);
  expect(solvedOnTheDay([{ day: '2027-01-05', d: day, ok: true, began: day }])).toEqual([day]);
  expect(solvedOnTheDay([{ day: '2027-01-05', d: day, ok: true }])).toEqual([]);
});
