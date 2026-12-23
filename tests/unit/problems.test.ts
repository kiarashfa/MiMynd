import { test } from 'node:test';
import { expect } from '@playwright/test';
import {
  answerLength,
  generateSheet,
  LEVEL_OPS,
  MAX_LEVEL,
  type Problem,
} from '../../src/engine/math/problems.ts';

const evaluate = (p: Problem) =>
  p.op === '+' ? p.a + p.b : p.op === '-' ? p.a - p.b : p.op === 'x' ? p.a * p.b : p.a / p.b;

test('sheets are reproducible from their seed', () => {
  expect(generateSheet(3, 20, 'seed-1')).toEqual(generateSheet(3, 20, 'seed-1'));
  expect(generateSheet(3, 20, 'seed-1')).not.toEqual(generateSheet(3, 20, 'seed-2'));
});

test('every level stays simple: small operands, whole positive answers', () => {
  const problems: string[] = [];
  for (let level = 1; level <= MAX_LEVEL; level++) {
    for (let s = 0; s < 40; s++) {
      const sheet = generateSheet(level, 50, `cap-${s}`);
      if (sheet.length !== 50) problems.push(`level ${level}: ${sheet.length} problems`);
      for (const p of sheet) {
        const text = `level ${level}: ${p.a} ${p.op} ${p.b} = ${p.answer}`;
        const ok =
          (LEVEL_OPS[level] ?? []).includes(p.op) &&
          evaluate(p) === p.answer &&
          Number.isInteger(p.answer) &&
          p.answer >= 1 &&
          p.answer <= 81 &&
          p.b <= 9 &&
          p.a <= (p.op === '/' ? 81 : 20) &&
          !(level < 4 && p.op === '+' && p.a > 9) &&
          answerLength(p) <= 2;
        if (!ok) problems.push(text);
      }
    }
  }
  expect(problems).toEqual([]);
});

test('a sheet shows every operation of its level and avoids repeats', () => {
  const sheet = generateSheet(5, 20, 'mix');
  expect(new Set(sheet.map((p) => p.op))).toEqual(new Set(['+', '-', 'x', '/']));
  expect(new Set(sheet.map((p) => `${p.a}${p.op}${p.b}`)).size).toBe(20);
});
