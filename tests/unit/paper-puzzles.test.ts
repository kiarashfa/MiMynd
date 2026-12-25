import { test } from 'node:test';
import { expect } from '@playwright/test';
import { passages } from '../../src/content/passages/en.ts';
import { passages as persian } from '../../src/content/passages/fa.ts';
import {
  leaves,
  patternSheet,
  readingSheets,
  readingType,
  sudokuSheet,
  tableValue,
  targetSheet,
  TIMES,
  trailMarks,
  trailSheet,
} from '../../src/engine/paper.ts';
import { puzzleFor } from '../../src/engine/puzzle/daily.ts';
import { unambiguous } from '../../src/engine/puzzle/pattern.ts';
import { conflicts, countSolutions, makeSudoku } from '../../src/engine/puzzle/sudoku.ts';
import { apply } from '../../src/engine/puzzle/target.ts';
import { countWords, MAX_WPM } from '../../src/engine/reading.ts';

const numbers = ['4F2A', '9C1B', 'D307', '61E8', 'B5A4', '2E9D', '7A30', 'C4F1', '0B6E', 'FFFF'];

test('sudoku: different puzzles with one solution each, rebuilt from the number', () => {
  for (const size of [4, 6] as const)
    for (const large of [false, true]) {
      const sheet = sudokuSheet('4F2A', size, large);
      expect(sheet.items).toHaveLength(large ? 2 : 4);
      expect(new Set(sheet.items.map((s) => s.puzzle.join(''))).size).toBe(sheet.items.length);
      for (const s of sheet.items) {
        expect(countSolutions(size, [...s.puzzle])).toBe(1);
        expect(conflicts(size, s.solution).size).toBe(0);
        expect(s.puzzle.every((v, i) => v === 0 || v === s.solution[i])).toBe(true);
      }
      expect(sudokuSheet('4F2A', size, large)).toEqual(sheet);
    }
  // Never the puzzle of a day.
  const day = puzzleFor('2026-12-24');
  expect(sudokuSheet('4F2A', 6, false).items).not.toContainEqual(makeSudoku(day.seed, 6));
});

test('patterns: every row has one right answer, and ten sheets hardly repeat', () => {
  for (const hard of [false, true]) {
    const rows = numbers.flatMap((n) => {
      const { items } = patternSheet(n, hard, false);
      expect(items).toHaveLength(10);
      expect(new Set(items.map((s) => s.shown.join())).size).toBe(10);
      expect(new Set(items.map((s) => s.rule)).size).toBe(4);
      return items;
    });
    for (const s of rows) expect(unambiguous(s.shown, s.next)).toBe(true);
    expect(new Set(rows.map((s) => s.shown.join())).size).toBeGreaterThan(80);
  }
  expect(patternSheet('D307', true, true).items).toHaveLength(8);
});

test('targets: the printed way uses each number at most once and gets there', () => {
  for (const hard of [false, true])
    for (const n of numbers) {
      const sheet = targetSheet(n, hard, false);
      expect(sheet.items).toHaveLength(8);
      for (const p of sheet.items) {
        expect(p.numbers).toHaveLength(hard ? 5 : 4);
        const left = [...p.numbers];
        for (const s of p.steps) {
          for (const v of [s.a, s.b]) {
            expect(left).toContain(v);
            left.splice(left.indexOf(v), 1);
          }
          expect(apply(s.a, s.op, s.b)).toBe(s.result);
          left.push(s.result);
        }
        expect(p.steps.at(-1)?.result).toBe(p.target);
      }
    }
});

test('trails: both kinds, and Start and End stand clear of every shape', () => {
  for (let i = 0; i < 200; i++) {
    const sheet = trailSheet(i.toString(16).toUpperCase().padStart(4, '0'));
    expect(sheet.items.map((t) => t.part)).toEqual(['A', 'B']);
    for (const trail of sheet.items) {
      const marks = trailMarks(trail, 189, 82, 10.5);
      expect(marks.map((m) => m.id)).toEqual([trail.order[0], trail.order.at(-1)]);
    }
  }
});

test('passages: none twice in a print, whatever the numbers', () => {
  for (const length of ['short', 'medium', 'long'] as const)
    for (const level of [undefined, 1, 2, 3] as const) {
      const ten = readingSheets(numbers, passages, length, level);
      expect(new Set(ten.map((s) => s.items[0]?.id)).size).toBe(10);
      expect(new Set(ten.map((s) => s.number)).size).toBe(10);
      expect(ten.every((s) => s.items[0]?.length === length)).toBe(true);
      expect(readingSheets(numbers.slice(0, 5), passages, length, level)).toEqual(ten.slice(0, 5));
      // The number on a sheet brings the same passage again.
      const again = readingSheets([ten[9]!.number], passages, length, level);
      expect(again).toEqual([ten[9]]);
    }
});

test('the time table reaches every passage', () => {
  for (const p of [...passages, ...persian]) {
    const { words } = TIMES[p.length];
    const count = countWords(p.text);
    expect(Math.min(...words.map((w) => Math.abs(w - count)))).toBeLessThanOrEqual(2);
  }
  for (const { words, seconds } of Object.values(TIMES))
    for (const w of words)
      for (const s of seconds) expect(tableValue(w, s)).toBeLessThanOrEqual(MAX_WPM);
  expect(tableValue(120, 60)).toBe(120);
  expect(tableValue(70, 15)).toBe(280);
});

test('every passage has a comfortable type size', () => {
  for (const p of [...passages, ...persian]) {
    expect(readingType(p.text, false)).toBeGreaterThanOrEqual(13);
    if (p.length !== 'long') expect(readingType(p.text, true)).toBeGreaterThanOrEqual(18);
  }
});

test('pages: sheets first, then a page of answers for every five', () => {
  expect(leaves(['a'], false)).toEqual([{ sheet: 'a' }]);
  expect(leaves(['a'], true)).toEqual([{ sheet: 'a' }, { answers: ['a'] }]);
  expect(leaves(numbers, true)).toHaveLength(12);
  expect(leaves(numbers, true).at(-1)).toEqual({ answers: numbers.slice(5) });
  expect(leaves(['a', 'b'], false, 2)).toEqual([
    { sheet: 'a', part: 0 },
    { sheet: 'a', part: 1 },
    { sheet: 'b', part: 0 },
    { sheet: 'b', part: 1 },
  ]);
  expect(leaves(numbers, true, 1, 10)).toHaveLength(11);
});
