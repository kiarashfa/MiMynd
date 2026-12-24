// Exercises made of words are compared only within one language.

import { test } from 'node:test';
import { expect } from '@playwright/test';
import { langKey, langOf, langTag } from '../../src/data/language.ts';
import type { ReadAloudResult, StoredResult, WordListResult } from '../../src/data/results.ts';
import { localeWeekStart } from '../../src/engine/sessions.ts';
import { personalBests, points } from '../../src/games/progress/feeds.ts';
import { resultFormat } from '../../src/games/progress/format.ts';
import { useT } from '../../src/i18n/index.ts';

const reading = (wpm: number, tag: object, ts: number): StoredResult<ReadAloudResult> => ({
  id: String(ts),
  ts,
  day: '2026-12-24',
  r: { g: 'read-aloud', c: { p: 'x', w: 60, len: 'short', ...tag }, m: { ms: 1, wpm }, ok: true },
});
const list = (f: number, tag: object, ts: number): StoredResult<WordListResult> => ({
  id: String(ts),
  ts,
  day: '2026-12-24',
  r: { g: 'word-list', c: { n: 10, s: 's', ...tag }, m: { f, x: 0 }, pace: 'standard', ok: true },
});

test('English leaves no mark, so older results are English', () => {
  expect(langTag('en')).toEqual({});
  expect(langTag('fa')).toEqual({ lg: 'fa' });
  expect(langOf({})).toBe('en');
  expect(langKey({})).toBe('');
  expect(langKey({ lg: 'fa' })).toBe(':fa');
});

test('each language has its own personal bests', () => {
  const bests = personalBests([
    reading(180, {}, 1),
    reading(120, { lg: 'fa' }, 2),
    list(9, {}, 3),
    list(6, { lg: 'fa' }, 4),
  ]);
  expect(Object.fromEntries(bests.map((b) => [b.key, b.value]))).toEqual({
    'read-aloud:short': 180,
    'read-aloud:short:fa': 120,
    'word-list:10:standard': 9,
    'word-list:10:standard:fa': 6,
  });
});

test('the Brain Profile keeps the languages apart, also in the self-check', () => {
  const check = { id: 'a', ts: 5, day: '2026-12-24' };
  const series = points(
    [reading(180, {}, 1), reading(120, { lg: 'fa' }, 2)],
    [
      { ...check, p: { c: 60_000, r: 8 } },
      { ...check, p: { c: 70_000, r: 7, lg: 'fa' } },
    ],
  ).map((p) => p.series);
  expect(series).toEqual([
    'read-aloud:short',
    'read-aloud:short:fa',
    'counting',
    'word-recall',
    'counting:fa',
    'word-recall:fa',
  ]);
});

test('a result in another language says so', () => {
  const { resultLabel } = resultFormat(useT(), 'en');
  expect(resultLabel(reading(180, {}, 1).r)).toBe('Read Aloud · Short');
  expect(resultLabel(reading(120, { lg: 'fa' }, 2).r)).toBe('Read Aloud · Short · فارسی');
});

test('the week starts on Saturday in Persian', () => {
  expect(localeWeekStart('fa')).toBe(6);
});
