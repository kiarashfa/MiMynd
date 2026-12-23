import { test } from 'node:test';
import { expect } from '@playwright/test';
import {
  generateTrials,
  MIN_RT,
  QUICK_TRIALS,
  scoreGoNoGo,
  STOP_SHARE,
  TRIALS,
} from '../../src/engine/gonogo.ts';
import {
  COLS,
  LEVEL_SIZES,
  makeTrials,
  ROWS,
  scoreSearch,
  suggestedLevel,
  TARGET,
} from '../../src/engine/search.ts';
import { A_COUNT, B_NUMBERS, makeTrail, MIN_GAP, tapTrail } from '../../src/engine/trails.ts';

test('Go/No-Go: a fixed share of stop trials, never first and never three in a row', () => {
  for (let s = 0; s < 100; s++) {
    for (const count of [TRIALS, QUICK_TRIALS]) {
      const trials = generateTrials(`s${s}`, count);
      expect(trials).toHaveLength(count);
      expect(trials.filter((t) => !t.go)).toHaveLength(Math.round(count * STOP_SHARE));
      expect(trials.slice(0, 3).every((t) => t.go)).toBe(true);
      for (let i = 2; i < count; i++)
        expect(!trials[i]?.go && !trials[i - 1]?.go && !trials[i - 2]?.go).toBe(false);
      expect(trials.every((t) => t.gap >= 700 && t.gap <= 1300)).toBe(true);
    }
  }
  expect(generateTrials('same')).toEqual(generateTrials('same'));
});

test('Go/No-Go scoring: hits, misses, false alarms, anticipations and the median', () => {
  const trials = generateTrials('score');
  const presses = new Map<number, number>();
  let go = 0;
  trials.forEach((t, i) => {
    if (t.go) presses.set(i, 300 + 10 * go++);
  });
  const perfect = scoreGoNoGo(trials, presses);
  expect(perfect).toMatchObject({ hits: go, misses: 0, falseAlarms: 0, accuracy: 1, valid: true });
  expect(perfect.medianRt).toBe(
    Math.round((300 + 10 * Math.floor((go - 1) / 2) + 300 + 10 * Math.ceil((go - 1) / 2)) / 2),
  );

  const firstGo = trials.findIndex((t) => t.go);
  const firstStop = trials.findIndex((t) => !t.go);
  presses.set(firstGo, MIN_RT - 1);
  presses.set(firstStop, 400);
  const mixed = scoreGoNoGo(trials, presses);
  expect(mixed).toMatchObject({ hits: go - 1, misses: 1, falseAlarms: 1 });
  expect(scoreGoNoGo(trials, new Map()).valid).toBe(false);
});

test('Trail Making: spread-out layouts, A in number order, B switching shapes', () => {
  for (let s = 0; s < 30; s++) {
    const a = makeTrail('A', `s${s}`);
    const b = makeTrail('B', `s${s}`);
    expect(a.nodes).toHaveLength(A_COUNT);
    expect(b.nodes).toHaveLength(B_NUMBERS * 2);
    for (const trail of [a, b]) {
      for (const [i, n] of trail.nodes.entries())
        for (const m of trail.nodes.slice(i + 1))
          expect(Math.hypot(n.x - m.x, n.y - m.y)).toBeGreaterThanOrEqual(MIN_GAP - 0.2);
      expect(trail.nodes.every((n) => n.x >= 8 && n.x <= 92 && n.y >= 8 && n.y <= 92)).toBe(true);
    }
    expect(a.order.map((id) => a.nodes.find((n) => n.id === id)?.label)).toEqual(
      Array.from({ length: A_COUNT }, (_, i) => i + 1),
    );
    const steps = b.order.map((id) => b.nodes.find((n) => n.id === id));
    expect(steps.map((n) => `${n?.label}${n?.shape[0]}`).slice(0, 4)).toEqual([
      '1c',
      '1s',
      '2c',
      '2s',
    ]);
  }
  expect(makeTrail('B', 'same')).toEqual(makeTrail('B', 'same'));
  const trail = makeTrail('A', 'tap');
  expect(tapTrail(trail, 0, 'a1')).toEqual({ right: true, step: 1 });
  expect(tapTrail(trail, 1, 'a3')).toEqual({ right: false, step: 1 });
});

test('Visual Search: one target per board, two board sizes per level, inside the board', () => {
  for (const level of [1, 2, 3] as const) {
    const trials = makeTrials(level, `l${level}`);
    const sizes = new Set(trials.map((t) => t.rings.length));
    expect([...sizes].sort((x, y) => x - y)).toEqual(LEVEL_SIZES[level]);
    for (const t of trials) {
      expect(t.rings.filter((r) => r.gap === TARGET)).toHaveLength(1);
      expect(t.rings[t.target]?.gap).toBe(TARGET);
      expect(t.rings.length).toBeLessThanOrEqual(COLS * ROWS);
      expect(t.rings.every((r) => r.x > 0 && r.x < 100 && r.y > 0 && r.y < 100)).toBe(true);
    }
  }
  expect(scoreSearch([900, 1200, 1500, 2000], [0, 1, 0, 0])).toEqual({
    medianMs: 1350,
    firstTry: 0.75,
    wrong: 1,
  });
  expect(suggestedLevel([])).toBe(1);
  expect(
    suggestedLevel([
      { level: 1, firstTry: 1 },
      { level: 1, firstTry: 0.95 },
    ]),
  ).toBe(2);
});
