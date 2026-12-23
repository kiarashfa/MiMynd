import { test } from 'node:test';
import { expect } from '@playwright/test';
import { dailyPlan, pickGymGame, type GymGame } from '../../src/engine/plan.ts';

const games: GymGame[] = [
  { id: 'n-back', domain: 'memory' },
  { id: 'spatial-span', domain: 'memory' },
  { id: 'word-list', domain: 'memory' },
  { id: 'go-no-go', domain: 'attention' },
  { id: 'visual-search', domain: 'attention' },
];

test('favors the domain practiced least lately', () => {
  const pick = pickGymGame({ games, recent: [], load: { memory: 4, attention: 1 }, seed: 'd1' });
  expect(pick?.domain).toBe('attention');
  expect(pick?.reason).toBe('least-practiced');
});

test('then the domain with the lowest trend', () => {
  const pick = pickGymGame({
    games,
    recent: [],
    load: { memory: 2, attention: 2 },
    trend: { memory: 95, attention: 110 },
    seed: 'd2',
  });
  expect(pick?.domain).toBe('memory');
  expect(pick?.reason).toBe('lowest-trend');
});

test('never repeats a game within three sessions', () => {
  for (let day = 0; day < 50; day++) {
    const recent = ['n-back', 'go-no-go'];
    const pick = pickGymGame({ games, recent, load: {}, seed: `day-${day}` });
    expect(recent).not.toContain(pick?.gameId);
  }
});

test('picks the game played longest ago within the domain', () => {
  const pick = pickGymGame({
    games,
    recent: ['word-list', 'go-no-go', 'n-back', 'visual-search'],
    load: { memory: 0, attention: 3 },
    seed: 'x',
  });
  expect(pick?.gameId).toBe('spatial-span');
});

test('is the same all day for the same seed, and the plan has three slots', () => {
  const input = { games, recent: [], load: {}, seed: '2027-03-14' };
  expect(pickGymGame(input)).toEqual(pickGymGame(input));
  expect(dailyPlan(input).map((s) => s.slot)).toEqual([1, 2, 3]);
  expect(dailyPlan({ ...input, games: [] }).map((s) => s.gameId)).toEqual([
    'speed-math',
    'read-aloud',
  ]);
});
