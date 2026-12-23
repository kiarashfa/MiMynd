import fs from 'node:fs';
import { test } from 'node:test';
import { expect } from '@playwright/test';
import {
  buildPictureRound,
  LEVELS,
  scorePictures,
  suggestedLevel,
  type LevelNumber,
} from '../../src/engine/pictures.ts';

const pool = JSON.parse(fs.readFileSync('src/content/pictures/pool.json', 'utf8')) as Record<
  string,
  { id: string; title: string; group: string; src: string; credit: string; offline?: string }[]
>;

test('the pool has three themes, each with an offline set, credits and no repeated titles', () => {
  expect(Object.keys(pool).sort()).toEqual(['cars', 'drinks', 'food']);
  for (const items of Object.values(pool)) {
    expect(items.length).toBeGreaterThanOrEqual(60);
    expect(items.filter((i) => i.offline)).toHaveLength(20);
    expect(new Set(items.map((i) => i.title)).size).toBe(items.length);
    for (const i of items) {
      expect(i.src).toMatch(/^\/(Xefy|eXir|Markey)\//);
      expect(i.credit).toMatch(/^\/(Xefy|eXir|Markey)\//);
      if (i.offline) expect(fs.existsSync(`public/${i.offline}`)).toBe(true);
    }
  }
});

test('rounds show twice the studied pictures, with no repeats, the same for the same seed', () => {
  for (const level of [1, 2, 3, 4] as LevelNumber[]) {
    for (const items of [
      ...Object.values(pool),
      ...Object.values(pool).map((i) => i.filter((x) => x.offline)),
    ]) {
      const round = buildPictureRound(items, level, `s${level}`);
      const k = (LEVELS[level - 1] as { k: number }).k;
      expect(round.studied).toHaveLength(k);
      expect(round.grid).toHaveLength(2 * k);
      expect(new Set(round.grid.map((p) => p.id)).size).toBe(2 * k);
      for (const s of round.studied) expect(round.grid).toContain(s);
    }
  }
  expect(buildPictureRound(pool['food'] ?? [], 2, 'same')).toEqual(
    buildPictureRound(pool['food'] ?? [], 2, 'same'),
  );
});

test('easy levels mix in other groups, hard levels the same groups', () => {
  let nearSame = 0;
  let farSame = 0;
  for (let s = 0; s < 30; s++) {
    for (const [level, add] of [
      [2, (n: number) => (farSame += n)],
      [3, (n: number) => (nearSame += n)],
    ] as const) {
      const round = buildPictureRound(pool['drinks'] ?? [], level, `g${s}`);
      const groups = new Set(round.studied.map((p) => p.group));
      add(round.grid.filter((p) => !round.studied.includes(p) && groups.has(p.group)).length);
    }
  }
  expect(nearSame).toBeGreaterThan(farSame * 2);
});

test('scoring takes false picks off the hits, and the level climbs after two strong rounds', () => {
  const round = buildPictureRound(pool['cars'] ?? [], 1, 'score');
  const fresh = round.grid.filter((p) => !round.studied.includes(p));
  expect(
    scorePictures(
      round,
      round.studied.map((p) => p.id),
    ),
  ).toEqual({
    hits: 4,
    falseAlarms: 0,
    value: 4,
  });
  expect(
    scorePictures(round, [round.studied[0]?.id ?? '', fresh[0]?.id ?? '', fresh[1]?.id ?? '']),
  ).toEqual({
    hits: 1,
    falseAlarms: 2,
    value: 0,
  });
  expect(suggestedLevel([])).toBe(1);
  expect(
    suggestedLevel([
      { level: 1, value: 4 },
      { level: 1, value: 4 },
    ]),
  ).toBe(2);
});
