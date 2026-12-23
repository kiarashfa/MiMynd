import { test } from 'node:test';
import { expect } from '@playwright/test';
import {
  clampIndex,
  profile,
  seriesIndex,
  seriesTrend,
  type Point,
} from '../../src/engine/profile.ts';

test('no index before three results; start is the median of the first five, now of the last seven', () => {
  expect(seriesIndex([10, 11], 'lower')).toEqual({ count: 2, needed: 1 });
  expect(seriesIndex([10, 10, 10], 'lower').index).toBe(100);
  // Times: start median 10, now median 8 -> 125.
  expect(seriesIndex([10, 10, 10, 10, 10, 8, 8, 8, 8, 8, 8, 8], 'lower').index).toBeCloseTo(125);
  // Scores: start 10, now 12 -> 120.
  expect(seriesIndex([10, 10, 10, 10, 10, 12, 12, 12, 12, 12, 12, 12], 'higher').index).toBeCloseTo(
    120,
  );
  expect(seriesTrend([10, 10, 10, 5], 'lower')).toEqual([undefined, undefined, 100, 100]);
  expect(clampIndex(400)).toBe(200);
  expect(clampIndex(10)).toBe(50);
});

const p = (
  axis: Point['axis'],
  group: string,
  series: string,
  value: number,
  ts: number,
  better: Point['better'] = 'lower',
): Point => ({
  axis,
  group,
  series,
  better,
  value,
  ts,
});

test('an axis uses the latest ready series of each feed and averages its feeds', () => {
  const points = [
    // An older mix, ready, with an index of 200.
    ...[4, 4, 4, 2, 2, 2, 2].map((v, i) => p('calculation', 'sm', 'sm:L1', v, i)),
    // The current mix, ready, at its start: 100.
    ...[3, 3, 3].map((v, i) => p('calculation', 'sm', 'sm:L2', v, 10 + i)),
    // Speed has two feeds: 100 and 150.
    ...[60, 60, 60].map((v, i) => p('speed', 'count', 'count', v, i)),
    ...[30, 30, 30, 20, 20, 20, 20, 20, 20, 20].map((v, i) => p('speed', 'stroop', 'stroop', v, i)),
  ];
  const [calc, speed, reading] = profile(points, ['calculation', 'speed', 'reading']);
  expect(calc?.index).toBeCloseTo(100);
  expect(speed?.index).toBeCloseTo(125);
  expect(reading?.index).toBeUndefined();
  expect(reading?.needed).toBe(3);
  expect(calc?.trend.length).toBeGreaterThan(0);
});

test('an axis that is not ready says how many results it needs', () => {
  const [recall] = profile([p('recall', 'r', 'r', 12, 1, 'higher')], ['recall']);
  expect(recall).toMatchObject({ index: undefined, needed: 2 });
});
