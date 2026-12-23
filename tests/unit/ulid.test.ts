import { test } from 'node:test';
import { expect } from '@playwright/test';
import { ulid, ulidFactory } from '../../src/data/ulid.ts';

const SHAPE = /^[0-9A-HJKMNP-TV-Z]{26}$/;

test('encodes the time like the reference implementation', () => {
  const make = ulidFactory(() => new Array(16).fill(0));
  expect(make(1469918176385).slice(0, 10)).toBe('01ARYZ6S41');
  expect(make(1469918176386)).toBe('01ARYZ6S420000000000000000');
});

test('ids have the standard shape and sort by time', () => {
  const ids = Array.from({ length: 200 }, (_, i) => ulid(1_800_000_000_000 + Math.floor(i / 7)));
  for (const id of ids) expect(id).toMatch(SHAPE);
  expect([...ids].sort()).toEqual(ids);
  expect(new Set(ids).size).toBe(ids.length);
});

test('ids in the same millisecond or after the clock moves back stay in order', () => {
  const make = ulidFactory(() => [...new Array(15).fill(0), 31]);
  const a = make(5000);
  const b = make(5000);
  const c = make(4000);
  expect(b > a).toBe(true);
  expect(c > b).toBe(true);
  expect(b.endsWith('0000000000000010')).toBe(true);
});
