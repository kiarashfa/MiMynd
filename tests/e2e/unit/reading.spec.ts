import { expect, test } from '@playwright/test';
import { passages } from '../../../src/content/passages/en.ts';
import { countWords, pickPassage, wordsPerMinute } from '../../../src/engine/reading.ts';

test('words and words per minute', () => {
  expect(countWords('  The cat sat,  on the mat. ')).toBe(6);
  expect(countWords('Well - this is it')).toBe(4);
  expect(wordsPerMinute(120, 60_000)).toBe(120);
  expect(wordsPerMinute(60, 20_000)).toBe(180);
  expect(wordsPerMinute(10, 0)).toBe(0);
});

test('passages have the promised lengths and unique ids', () => {
  const ranges = { short: [50, 75], medium: [100, 140], long: [170, 230] } as const;
  const problems: string[] = [];
  for (const p of passages) {
    const n = countWords(p.text);
    const [min, max] = ranges[p.length];
    if (n < min || n > max) problems.push(`${p.id}: ${n} words`);
    if (p.text.includes('\u2014')) problems.push(`${p.id}: long dash`);
  }
  expect(problems).toEqual([]);
  expect(new Set(passages.map((p) => p.id)).size).toBe(passages.length);
  for (const len of ['short', 'medium', 'long'] as const)
    expect(passages.filter((p) => p.length === len).length).toBeGreaterThanOrEqual(4);
});

test('the next passage is one not read yet, then the one read longest ago', () => {
  const shorts = passages.filter((p) => p.length === 'short').map((p) => p.id);
  const read = shorts.slice(0, -1);
  expect(pickPassage(passages, 'en', 'short', read, 's')?.id).toBe(shorts.at(-1));
  const all = [...shorts, ...shorts.slice(1)];
  expect(pickPassage(passages, 'en', 'short', all, 's')?.id).toBe(shorts[0]);
  expect(pickPassage(passages, 'xx', 'short', [], 's')).toBeUndefined();
});
