import { test } from 'node:test';
import { expect } from '@playwright/test';
import { STROOP_COLORS, stroopList } from '../../src/engine/stroop.ts';

test('the matching list matches, the mixed list never does, and ink never repeats in a row', () => {
  const matching = stroopList('matching', 24, 'x');
  const mixed = stroopList('mixed', 24, 'x');
  expect(matching.every((i) => i.word === i.ink)).toBe(true);
  expect(mixed.every((i) => i.word !== i.ink)).toBe(true);
  for (const list of [matching, mixed])
    for (let i = 1; i < list.length; i++) expect(list[i]?.ink).not.toBe(list[i - 1]?.ink);
  expect(new Set(mixed.map((i) => i.ink))).toEqual(new Set(STROOP_COLORS));
  expect(stroopList('mixed', 24, 'x')).toEqual(mixed);
});
