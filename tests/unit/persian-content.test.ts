// The Persian texts of the exercises: words, names, picture titles and actors.

import fs from 'node:fs';
import { test } from 'node:test';
import { expect } from '@playwright/test';
import { names } from '../../src/content/names/fa.ts';
import { words } from '../../src/content/words/fa.ts';
import { buildFamousRound, typedName, type Person } from '../../src/engine/famous.ts';
import { normalize, withinOne } from '../../src/engine/recall.ts';

const json = (file: string) => JSON.parse(fs.readFileSync(`src/content/${file}`, 'utf8'));
const titles = json('pictures/fa.json') as Record<string, string>;
const pool = json('pictures/pool.json') as Record<string, { id: string }[]>;
const common = json('people/tmdb.json').people as Person[];
const persian = json('people/fa.json') as {
  fetched: string;
  names: Record<string, string>;
  people: Person[];
};
const PERSIAN = /^[\u0600-\u06ff\u200c ]+$/;

/** Pairs a forgiven typo could mix up. */
function twins(list: readonly string[]): string[] {
  const keys = list.map(normalize);
  return keys.flatMap((a, i) =>
    keys
      .slice(i + 1)
      .filter((b) => a === b || (a.length >= 4 && b.length >= 4 && withinOne(a, b)))
      .map((b) => `${a} ${b}`),
  );
}

test('Persian words: plenty, one word each, none a typo away from another', () => {
  expect(words.length).toBeGreaterThan(400);
  for (const w of words) expect(w).toMatch(/^[\u0621-\u06cc\u200c]+$/);
  expect(twins(words)).toEqual([]);
});

test('Persian names: enough for both, none a typo away from another', () => {
  expect(names.f.length).toBeGreaterThan(50);
  expect(names.m.length).toBeGreaterThan(50);
  expect(twins([...names.f, ...names.m])).toEqual([]);
});

test('no old spelling and no Arabic letters in any Persian text', () => {
  const all = [
    ...words,
    ...names.f,
    ...names.m,
    ...Object.values(titles),
    ...Object.values(persian.names),
    ...persian.people.map((p) => p.name),
  ];
  for (const text of all) {
    expect(text).not.toMatch(/ه\u0654|\u06c0|[يك]/);
    expect(text).toBe(text.trim());
  }
});

test('every picture has a Persian title', () => {
  const ids = new Set(Object.values(pool).flatMap((l) => l.map((p) => p.id)));
  expect([...ids].filter((id) => !titles[id])).toEqual([]);
  for (const title of Object.values(titles)) expect(title).toMatch(/[\u0600-\u06ff]/);
});

test('every actor has a Persian name, and the Iranian actors are balanced over the tiers', () => {
  expect(common.filter((p) => !persian.names[p.id]).map((p) => p.name)).toEqual([]);
  for (const name of Object.values(persian.names)) expect(name).toMatch(PERSIAN);
  const ids = new Set(common.map((p) => p.id));
  expect(persian.people.filter((p) => ids.has(p.id))).toEqual([]);
  expect(new Set(persian.people.map((p) => p.id)).size).toBe(persian.people.length);
  for (const tier of [1, 2, 3])
    for (const gender of ['f', 'm'])
      expect(
        persian.people.filter((p) => p.tier === tier && p.gender === gender).length,
        `tier ${tier} ${gender}`,
      ).toBeGreaterThan(10);
});

test('wrong names come from the same group, and every round is full', () => {
  const own = persian.people.map((p) => ({ ...p, own: true as const }));
  const all = [...common.map((p) => ({ ...p, name: persian.names[p.id] ?? p.name })), ...own];
  const isOwn = new Set(own.map((p) => p.name));
  for (const tier of [1, 2, 3] as const)
    for (const era of [undefined, 'classic', 'modern', 'recent'] as const)
      for (let i = 0; i < 12; i++) {
        const mixed = buildFamousRound(all, tier, 6, `s${i}`, new Set(), era);
        const iranian = buildFamousRound(own, tier, 6, `s${i}`, new Set(), era);
        for (const round of [mixed, iranian]) {
          expect(round.people).toHaveLength(6);
          round.people.forEach((p, k) => {
            const choices = round.choices[k] as string[];
            expect(new Set(choices).size).toBe(4);
            expect(choices).toContain(p.name);
            expect(choices.filter((c) => isOwn.has(c)).length).toBe(isOwn.has(p.name) ? 4 : 0);
          });
        }
      }
});

test('a Persian name may be typed in full or as the family name', () => {
  expect(typedName('رضا بیک‌ایمانوردی', 'بیک ایمانوردی')).toBe(true);
  expect(typedName('رابرت داونی جونیور', 'داونی')).toBe(true);
  expect(typedName('شهاب حسینی', 'حسيني')).toBe(true);
  expect(typedName('شهاب حسینی', 'شهاب')).toBe(false);
});
