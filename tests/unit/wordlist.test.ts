import { test } from 'node:test';
import { expect } from '@playwright/test';
import { studyMs, suggestedSize } from '../../src/engine/wordlist.ts';

test('study time is four seconds a word, more at the relaxed pace', () => {
  expect(studyMs(10, 'standard')).toBe(40_000);
  expect(studyMs(30, 'standard')).toBe(120_000);
  expect(studyMs(20, 'relaxed')).toBe(120_000);
});

test('the suggested size grows after two strong lists and shrinks after two weak ones', () => {
  expect(suggestedSize([])).toBe(10);
  expect(suggestedSize([{ size: 10, found: 9 }])).toBe(10);
  expect(
    suggestedSize([
      { size: 10, found: 9 },
      { size: 10, found: 8 },
    ]),
  ).toBe(20);
  expect(
    suggestedSize([
      { size: 10, found: 9 },
      { size: 10, found: 8 },
      { size: 20, found: 7 },
      { size: 20, found: 6 },
    ]),
  ).toBe(10);
  // A list of another size played by choice does not move the suggestion.
  expect(
    suggestedSize([
      { size: 30, found: 30 },
      { size: 30, found: 30 },
    ]),
  ).toBe(10);
});
