import { test } from 'node:test';
import { expect } from '@playwright/test';
import * as en from '../../src/content/passages/en.ts';
import * as fa from '../../src/content/passages/fa.ts';
import { countWords, pickPassage, wordsPerMinute } from '../../src/engine/reading.ts';

const { passages } = en;

test('words and words per minute', () => {
  expect(countWords('  The cat sat,  on the mat. ')).toBe(6);
  expect(countWords('Well - this is it')).toBe(4);
  expect(wordsPerMinute(120, 60_000)).toBe(120);
  expect(wordsPerMinute(60, 20_000)).toBe(180);
  expect(wordsPerMinute(10, 0)).toBe(0);
});

test('passages have the promised lengths and unique ids', () => {
  const ranges = { short: [50, 70], medium: [105, 135], long: [180, 215] } as const;
  const problems: string[] = [];
  const all = [en, fa].flatMap(({ books, passages }) => passages.map((p) => ({ p, books })));
  for (const { p, books } of all) {
    const n = countWords(p.text);
    const [min, max] = ranges[p.length];
    if (n < min || n > max) problems.push(`${p.id}: ${n} words`);
    if (/[\u2013\u2014]|--/.test(p.text)) problems.push(`${p.id}: dash`);
    if (!books[p.book]) problems.push(`${p.id}: no book ${p.book}`);
    if (!/[.!?؟…][\u2019\u201d'"»]?\.?$/.test(p.text)) problems.push(`${p.id}: ends mid-sentence`);
  }
  expect(problems).toEqual([]);
  expect(new Set(all.map(({ p }) => p.id)).size).toBe(all.length);
  // Four months of daily plans (one medium a day) before a passage comes back.
  expect(passages.filter((p) => p.length === 'short').length).toBeGreaterThanOrEqual(45);
  expect(passages.filter((p) => p.length === 'medium').length).toBeGreaterThanOrEqual(120);
  expect(passages.filter((p) => p.length === 'long').length).toBeGreaterThanOrEqual(45);
  // Every book listed is used.
  for (const { books, passages } of [en, fa])
    for (const key of Object.keys(books)) expect(passages.some((p) => p.book === key)).toBe(true);
});

test('the next passage is one not read yet, then the one read longest ago', () => {
  const shorts = passages.filter((p) => p.length === 'short').map((p) => p.id);
  const read = shorts.slice(0, -1);
  expect(pickPassage(passages, 'en', 'short', read, 's')?.id).toBe(shorts.at(-1));
  const all = [...shorts, ...shorts.slice(1)];
  expect(pickPassage(passages, 'en', 'short', all, 's')?.id).toBe(shorts[0]);
  expect(pickPassage(passages, 'xx', 'short', [], 's')).toBeUndefined();
});
