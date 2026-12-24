// The Practice grid's column rule: for any number of exercises, the last row is full or at least
// half full, and the width bands match the container queries on the page.

import fs from 'node:fs';
import { test } from 'node:test';
import { expect } from '@playwright/test';
import {
  acceptable,
  bandStarts,
  columnPlan,
  columnsFor,
  MIN_TILE,
  SOFT_TILE,
  GAP,
  LEARN_TILES,
} from '../../src/lib/practice-grid.ts';

const width = (cols: number, container: number) => (container - (cols - 1) * GAP) / cols;

test('twelve exercises fill whole rows on wide screens', () => {
  expect(columnsFor(12, 82.5)).toBe(4);
  expect(columnsFor(12, 76)).toBe(4);
  expect(columnsFor(12, 48.25)).toBe(3);
});

test('any count from 2 to 40 leaves a last row at least half full, with tiles never too small', () => {
  for (let n = 2; n <= 40; n++) {
    for (const start of bandStarts()) {
      const cols = columnsFor(n, start);
      const fits = acceptable(n, cols);
      if (fits) expect(n % cols === 0 || (n % cols) * 2 >= cols, `${n} at ${start}`).toBe(true);
      if (cols > 1) expect(width(cols, start)).toBeGreaterThanOrEqual(SOFT_TILE - 0.001);
    }
  }
});

test('a new exercise does not break the layout', () => {
  for (const n of [13, 14, 15]) {
    for (const start of bandStarts().filter((s) => s >= 2 * MIN_TILE + GAP)) {
      const cols = columnsFor(n, start);
      expect(acceptable(n, cols), `${n} exercises at ${start}rem`).toBe(true);
    }
  }
});

test('the page has one container query per band, in order', () => {
  const page = fs.readFileSync('src/pages/[...locale]/practice/index.astro', 'utf8');
  const bands = [...page.matchAll(/@container practice \(min-width: ([\d.]+)rem\)/g)].map((m) =>
    Number(m[1]),
  );
  expect([0, ...bands]).toEqual(bandStarts());
  expect(columnPlan(12)).toHaveLength(bandStarts().length);
});

test('the Learn index uses larger tiles with the same rule', () => {
  // Six articles: three by two on a wide screen, two by three on a tablet, one column on a phone.
  expect(columnsFor(6, 82.5, LEARN_TILES)).toBe(3);
  expect(columnsFor(6, 55, LEARN_TILES)).toBe(2);
  expect(columnsFor(6, 20, LEARN_TILES)).toBe(1);
  for (let n = 2; n <= 24; n++) {
    for (const start of bandStarts(LEARN_TILES)) {
      const cols = columnsFor(n, start, LEARN_TILES);
      if (acceptable(n, cols) && cols > 1)
        expect(width(cols, start), `${n} at ${start}`).toBeGreaterThanOrEqual(
          LEARN_TILES.soft - 0.001,
        );
    }
  }
});

test('the Learn page has one container query per band, in order', () => {
  const page = fs.readFileSync('src/pages/[...locale]/learn/index.astro', 'utf8');
  const bands = [...page.matchAll(/@container learn \(min-width: ([\d.]+)rem\)/g)].map((m) =>
    Number(m[1]),
  );
  expect([0, ...bands]).toEqual(bandStarts(LEARN_TILES));
});
