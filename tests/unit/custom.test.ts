// Hand-set practice rounds: the engines accept the choices, and nothing changes for automatic ones.

import { test } from 'node:test';
import { expect } from '@playwright/test';
import { generateTrials } from '../../src/engine/gonogo.ts';
import { generateSheet } from '../../src/engine/math/problems.ts';
import { buildPictureRound, canLeaveOutLookAlikes } from '../../src/engine/pictures.ts';

test('Speed Math keeps to the picked operations and teens', () => {
  const minus = generateSheet(1, 20, 'a', { ops: ['-'], teens: false });
  expect(minus.every((p) => p.op === '-' && p.answer <= 9)).toBe(true);
  const teens = generateSheet(1, 40, 'a', { ops: ['+'], teens: true });
  expect(teens.some((p) => p.a >= 10)).toBe(true);
});

test('Go / No-Go takes a share of stop shapes', () => {
  const stops = (share: number) =>
    generateTrials('s', 60, 'standard', share).filter((t) => !t.go).length;
  expect(stops(0.1)).toBe(6);
  expect(stops(0.4)).toBe(24);
});

test('Picture Recall takes a count and look-alikes of your own', () => {
  const pool = Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, group: `g${i % 5}` }));
  const round = buildPictureRound(pool as never, { k: 4, near: false }, 'x');
  expect(round.studied).toHaveLength(4);
  expect(round.grid).toHaveLength(8);
  expect(canLeaveOutLookAlikes(pool as never, 4)).toBe(true);
  expect(canLeaveOutLookAlikes(pool as never, 6)).toBe(false);
});
