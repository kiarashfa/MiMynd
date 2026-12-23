import { test } from 'node:test';
import { expect } from '@playwright/test';
import { names } from '../../src/content/names/en.ts';
import { drawFace } from '../../src/engine/face-art.ts';
import { baseFace, faceDistance, faceSet, FEATURES, geometry } from '../../src/engine/faces.ts';
import { ladderSize } from '../../src/engine/ladder.ts';
import {
  buildRound,
  CHOICES,
  freshestSeed,
  suggestedSize,
  typedMatches,
} from '../../src/engine/namefaces.ts';
import { normalize, withinOne } from '../../src/engine/recall.ts';

const beards = new Set<string>(FEATURES.beard);

test('a set never repeats a feature, and every face has two from different groups', () => {
  for (let s = 0; s < 40; s++) {
    const set = faceSet(`seed-${s}`, 8);
    const all = set.flatMap((f) => f.features);
    expect(new Set(all).size).toBe(all.length);
    for (const face of set) {
      expect(face.features).toHaveLength(2);
      const groups = face.features.map(
        (f) =>
          Object.entries(FEATURES).find(([, list]) => (list as readonly string[]).includes(f))?.[0],
      );
      expect(new Set(groups).size).toBe(2);
      if (face.pres === 'f') expect(face.features.some((f) => beards.has(f))).toBe(false);
    }
  }
});

test('sets are spread out: their closest pair is farther apart than a random pick', () => {
  let spread = 0;
  let random = 0;
  for (let s = 0; s < 20; s++) {
    const set = faceSet(`spread-${s}`, 6);
    const rand = Array.from({ length: 6 }, (_, i) => baseFace(`spread-${s}:${i * 7 + 3}`));
    const closest = (fs: typeof set) =>
      Math.min(...fs.flatMap((a, i) => fs.slice(i + 1).map((b) => faceDistance(a, b))));
    spread += closest(set);
    random += closest(rand);
  }
  expect(spread).toBeGreaterThan(random * 1.3);
});

test('faces are the same for the same seed and keep a normal size', () => {
  expect(faceSet('same', 5)).toEqual(faceSet('same', 5));
  for (let i = 0; i < 300; i++) {
    const g = geometry(baseFace(`size-${i}`));
    expect(g.rx).toBeGreaterThanOrEqual(36);
    expect(g.rx).toBeLessThanOrEqual(44);
    expect(g.ry).toBeGreaterThanOrEqual(48);
    expect(g.ry).toBeLessThanOrEqual(56);
    // Mouth below the nose, chin below the mouth, eyes inside the head.
    expect(g.my).toBeGreaterThan(g.ny);
    expect(g.chinY).toBeGreaterThan(g.my + 6);
    expect(g.ex + g.ew).toBeLessThan(g.rx);
    // Brows and lips never shrink away to nothing.
    expect(g.bt).toBeGreaterThanOrEqual(1.8);
    expect(g.lf).toBeGreaterThanOrEqual(2.4);
  }
});

test('a drawing is clean markup with ids unique to its key', () => {
  for (const face of faceSet('draw', 8)) {
    const svg = drawFace(face, 'k1');
    expect(svg).not.toMatch(/NaN|undefined/);
    expect(svg.match(/<(path|circle|rect|ellipse|g|clipPath)\b/g)?.length).toBeGreaterThan(10);
    for (const tag of ['g', 'clipPath'])
      expect((svg.match(new RegExp(`<${tag}\\b`, 'g')) ?? []).length).toBe(
        (svg.match(new RegExp(`</${tag}>`, 'g')) ?? []).length,
      );
    const ids = [...svg.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id?.includes(`k1${face.id}`))).toBe(true);
  }
});

test('no two names are one letter apart, across both lists', () => {
  const all = [...names.f, ...names.m].map(normalize);
  expect(new Set(all).size).toBe(all.length);
  const clashes: string[] = [];
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i] as string;
      const b = all[j] as string;
      if (a.length >= 4 && b.length >= 4 && withinOne(a, b)) clashes.push(`${a}/${b}`);
    }
  expect(clashes).toEqual([]);
});

test('a round gives unique names that fit each face, and fair choices', () => {
  for (let s = 0; s < 30; s++) {
    const round = buildRound(`r${s}`, 6, names);
    const given = round.pairs.map((p) => p.name);
    expect(new Set(given).size).toBe(6);
    for (const p of round.pairs) expect(names[p.face.pres]).toContain(p.name);
    expect([...round.order].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    round.order.forEach((i, q) => {
      const choices = round.choices[q] as string[];
      expect(choices).toHaveLength(CHOICES);
      expect(new Set(choices).size).toBe(CHOICES);
      expect(choices).toContain(round.pairs[i]?.name);
      for (const c of choices) expect(given).toContain(c);
    });
  }
  expect(buildRound('same', 5, names)).toEqual(buildRound('same', 5, names));
});

test('typed names forgive case, accents and one letter on longer names', () => {
  expect(typedMatches('Greta', 'greta')).toBe(true);
  expect(typedMatches('Greta', 'Gretta')).toBe(true);
  expect(typedMatches('Ines', 'Inés')).toBe(true);
  expect(typedMatches('Eva', 'Ava')).toBe(false);
  expect(typedMatches('Greta', 'Rita')).toBe(false);
  expect(typedMatches('Greta', '')).toBe(false);
});

test('the set size climbs one step after two strong rounds', () => {
  expect(suggestedSize([])).toBe(4);
  expect(
    suggestedSize([
      { size: 4, found: 4 },
      { size: 4, found: 4 },
    ]),
  ).toBe(5);
  expect(
    suggestedSize([
      { size: 4, found: 4 },
      { size: 4, found: 4 },
      { size: 5, found: 2 },
      { size: 5, found: 1 },
    ]),
  ).toBe(4);
  expect(ladderSize([1, 2, 3], [{ size: 1, score: 1 }], 0.8, 0.4)).toBe(1);
});

test('a new round avoids the names of the last rounds where it can', () => {
  const recent = ['a', 'b', 'c'].map((seed) => ({ seed, size: 8 }));
  const used = new Set(
    recent.flatMap((r) => buildRound(r.seed, 8, names).pairs.map((p) => p.name)),
  );
  const candidates = Array.from({ length: 12 }, (_, i) => `cand-${i}`);
  const overlap = (seed: string) =>
    buildRound(seed, 8, names).pairs.filter((p) => used.has(p.name)).length;
  const picked = freshestSeed(candidates, 8, recent, names);
  expect(overlap(picked)).toBe(Math.min(...candidates.map(overlap)));
  expect(freshestSeed(['only'], 4, [], names)).toBe('only');
});
