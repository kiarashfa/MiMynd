import { test } from 'node:test';
import { expect } from '@playwright/test';
import {
  columns,
  kindOf,
  pageCount,
  paperSheets,
  sheetNumbers,
  type PaperOptions,
} from '../../src/engine/math/paper.ts';

const options: PaperOptions = {
  problems: 50,
  sheets: 5,
  ops: ['x', '+', '-'],
  teens: false,
  large: false,
  answers: true,
};
const numbers = ['4F2A', '9C1B', 'D307', '61E8', 'B5A4'];

test('a sheet is rebuilt from its number, whatever else is printed with it', () => {
  const five = paperSheets(options, numbers);
  expect(five.map((s) => s.number)).toEqual(numbers);
  expect(new Set(five.map((s) => JSON.stringify(s.problems))).size).toBe(5);
  expect(paperSheets({ ...options, sheets: 1, answers: false }, ['D307'])[0]).toEqual(five[2]);
  // The order in which the operations were ticked does not matter.
  expect(paperSheets({ ...options, ops: ['+', '-', 'x'] }, numbers)).toEqual(five);
});

test('every problem is right, with only the operations asked for', () => {
  const right = { '+': (a: number, b: number) => a + b, '-': (a: number, b: number) => a - b };
  for (const teens of [true, false])
    for (const sheet of paperSheets({ ...options, ops: ['+', '-'], teens }, numbers)) {
      expect(sheet.problems).toHaveLength(50);
      for (const p of sheet.problems) {
        expect(['+', '-']).toContain(p.op);
        expect(p.answer).toBe(right[p.op as '+' | '-'](p.a, p.b));
      }
    }
  // Teens do nothing without plus or minus.
  const times = { ...options, ops: ['x' as const] };
  expect(paperSheets({ ...times, teens: true }, numbers)).toEqual(paperSheets(times, numbers));
});

test('columns of ten, numbered from top to bottom', () => {
  const [fifty] = paperSheets(options, numbers);
  const cols = columns(fifty!);
  expect(cols.map((c) => c.length)).toEqual([10, 10, 10, 10, 10]);
  expect(cols.flat().map((x) => x.n)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
  expect(cols.flat().map((x) => x.problem)).toEqual(fifty!.problems);
  const [large] = paperSheets({ ...options, large: true }, numbers);
  expect(columns(large!).map((c) => c.length)).toEqual([10, 10]);
  expect(kindOf({ ...options, large: true })).toBe('large');
  expect(kindOf({ ...options, problems: 20 })).toBe('twenty');
});

test('sheet numbers are four characters and all different', () => {
  const draws = [1, 1, 65535, 255, 1, 4096];
  expect(sheetNumbers(4, () => draws.shift()!)).toEqual(['0001', 'FFFF', '00FF', '1000']);
  expect(pageCount(options)).toBe(6);
  expect(pageCount({ ...options, answers: false })).toBe(5);
});
