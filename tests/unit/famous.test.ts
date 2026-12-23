import fs from 'node:fs';
import { test } from 'node:test';
import { expect } from '@playwright/test';
import {
  buildFamousRound,
  isFresh,
  ROUND_SIZE,
  suggestedTier,
  typedName,
  type Person,
  type Tier,
} from '../../src/engine/famous.ts';

const data = JSON.parse(fs.readFileSync('src/content/people/tmdb.json', 'utf8')) as {
  fetched: string;
  people: Person[];
};

test('the list has three tiers, both genders, a photo for everyone and a fetch date', () => {
  expect(data.fetched).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  for (const tier of [1, 2, 3])
    for (const g of ['f', 'm'])
      expect(data.people.filter((p) => p.tier === tier && p.gender === g).length).toBeGreaterThan(
        12,
      );
  expect(data.people.every((p) => p.path.startsWith('/') && p.name)).toBe(true);
  expect(new Set(data.people.map((p) => p.id)).size).toBe(data.people.length);
});

test('a round takes one tier, mixes women and men, and gives fair choices', () => {
  for (const tier of [1, 2, 3] as Tier[]) {
    const round = buildFamousRound(data.people, tier, ROUND_SIZE, `t${tier}`);
    expect(round.people).toHaveLength(ROUND_SIZE);
    expect(round.people.every((p) => p.tier === tier)).toBe(true);
    expect(new Set(round.people.map((p) => p.gender)).size).toBe(2);
    round.people.forEach((p, i) => {
      const choices = round.choices[i] as string[];
      expect(choices).toHaveLength(4);
      expect(new Set(choices).size).toBe(4);
      expect(choices).toContain(p.name);
      for (const name of choices) {
        const other = data.people.find((o) => o.name === name) as Person;
        expect(other.gender).toBe(p.gender);
        expect(other.tier).toBeLessThanOrEqual(tier);
      }
    });
  }
  expect(buildFamousRound(data.people, 2, 6, 'same')).toEqual(
    buildFamousRound(data.people, 2, 6, 'same'),
  );
});

test('people from recent rounds are avoided', () => {
  const first = buildFamousRound(data.people, 1, ROUND_SIZE, 'a');
  const avoid = new Set(first.people.map((p) => p.id));
  const next = buildFamousRound(data.people, 1, ROUND_SIZE, 'b', avoid);
  expect(next.people.some((p) => avoid.has(p.id))).toBe(false);
});

test('typed names: full name or family name, one letter forgiven', () => {
  expect(typedName('Harrison Ford', 'harrison ford')).toBe(true);
  expect(typedName('Harrison Ford', 'Ford')).toBe(true);
  expect(typedName('Leonardo DiCaprio', 'dicaprio')).toBe(true);
  expect(typedName('Leonardo DiCaprio', 'Leonardo Dicapro')).toBe(true);
  expect(typedName('Robert Downey Jr.', 'Robert Downey')).toBe(true);
  expect(typedName('Zoë Kravitz', 'Zoe Kravitz')).toBe(true);
  expect(typedName('Harrison Ford', 'Harrison')).toBe(false);
  expect(typedName('Harrison Ford', '')).toBe(false);
});

test('the list stops being used after six months, and the tier climbs', () => {
  expect(isFresh('2026-12-17', new Date('2027-03-01'))).toBe(true);
  expect(isFresh('2026-12-17', new Date('2027-07-01'))).toBe(false);
  expect(suggestedTier([])).toBe(1);
  expect(
    suggestedTier([
      { tier: 1, found: 6, size: 6 },
      { tier: 1, found: 5, size: 6 },
    ]),
  ).toBe(2);
});
