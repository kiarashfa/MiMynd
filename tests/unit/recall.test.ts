import { test } from 'node:test';
import { expect } from '@playwright/test';
import { words } from '../../src/content/words/en.ts';
import { normalize, pickWords, scoreRecall, withinOne } from '../../src/engine/recall.ts';

test('normalizing ignores case, accents and punctuation', () => {
  expect(normalize(' Café! ')).toBe('cafe');
  expect(normalize('TEA-POT')).toBe('teapot');
});

test('one letter apart', () => {
  expect(withinOne('garden', 'garden')).toBe(true);
  expect(withinOne('garden', 'gardn')).toBe(true);
  expect(withinOne('garden', 'gardens')).toBe(true);
  expect(withinOne('garden', 'warden')).toBe(true);
  expect(withinOne('garden', 'gradne')).toBe(false);
  expect(withinOne('cat', 'cart')).toBe(true);
});

test('scoring forgives small typos but never lets one word count twice', () => {
  const list = ['garden', 'pillow', 'cat', 'violin'];
  const score = scoreRecall(list, ['Garden', 'pilow', 'car', 'garden', 'violin', 'violn', 'zebra']);
  expect(score.found.sort()).toEqual(['garden', 'pillow', 'violin']);
  expect(score.extra.sort()).toEqual(['car', 'garden', 'violn', 'zebra']);
});

test('the word pool has no near twins, and lists differ from the last one', () => {
  const clashes: string[] = [];
  for (let i = 0; i < words.length; i++)
    for (let j = i + 1; j < words.length; j++) {
      const a = words[i] as string;
      const b = words[j] as string;
      if ((a.length >= 4 || b.length >= 4) && withinOne(a, b)) clashes.push(`${a}/${b}`);
    }
  expect(clashes).toEqual([]);
  const first = pickWords(words, 30, 'a');
  expect(new Set(first).size).toBe(30);
  expect(pickWords(words, 30, 'a')).toEqual(first);
  const second = pickWords(words, 30, 'b', first);
  expect(second.filter((w) => first.includes(w))).toEqual([]);
});
