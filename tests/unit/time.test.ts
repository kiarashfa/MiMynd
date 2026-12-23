import { test } from 'node:test';
import { expect } from '@playwright/test';
import { localDate, tzOffsetMin } from '../../src/engine/time.ts';

test('localDate uses the local calendar day', () => {
  expect(localDate(new Date(2027, 2, 14, 23, 59, 59))).toBe('2027-03-14');
  expect(localDate(new Date(2027, 0, 1, 0, 0, 0))).toBe('2027-01-01');
  expect(localDate(new Date(987, 11, 31))).toBe('0987-12-31');
});

test('tzOffsetMin is minutes east of UTC', () => {
  const now = new Date();
  expect(tzOffsetMin(now)).toBe(-now.getTimezoneOffset() || 0);
});
