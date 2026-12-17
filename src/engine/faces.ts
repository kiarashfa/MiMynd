// Generated faces for Name and Face. A face is a point in a space of 18 shape dimensions (jaw,
// chin, eyes, brows, nose, lips, ears...) plus skin, hair, age and two memorable features. A study
// set picks faces far apart in that space and never repeats a feature, so every face differs in
// its shape and also has something only it has. Everything follows from the seed, so a set can be
// drawn again from its seed alone. The algorithm is versioned in the seed prefix: change it only
// together with a new prefix.

import { createRng, hashString, type Rng } from './rng.ts';

export const DIMS = [
  'w',
  'h',
  'jaw',
  'chin',
  'cheek',
  'eyeS',
  'eyeD',
  'eyeT',
  'browT',
  'browH',
  'browA',
  'noseL',
  'noseW',
  'noseB',
  'mouthW',
  'lipF',
  'earS',
  'fore',
] as const;
export type Dim = (typeof DIMS)[number];

export type Presentation = 'f' | 'm';
export type HairColor =
  'black' | 'dark' | 'brown' | 'chestnut' | 'auburn' | 'blond' | 'platinum' | 'gray' | 'white';
export type HairStyle =
  'long' | 'bob' | 'pony' | 'curly' | 'bun' | 'short' | 'side' | 'bald' | 'buzz' | 'swept' | 'afro';

export const FEATURES = {
  head: ['beanie', 'flatcap', 'headscarf', 'beret', 'headband'],
  hair: ['streak', 'dyed', 'afro', 'braid', 'topknot'],
  face: ['freckles', 'mole', 'scar', 'bushy', 'gap', 'dimples', 'bigears'],
  eyes: ['bigframes', 'cateye', 'roundgold', 'thickblack'],
  neck: ['bowtie', 'scarf', 'hoops', 'pendant', 'turtleneck', 'stripes', 'collar'],
  beard: ['fullbeard', 'handlebar', 'goatee', 'sideburns', 'stubble'],
} as const;
export type FeatureGroup = keyof typeof FEATURES;
export type Feature = (typeof FEATURES)[FeatureGroup][number];

const ONLY_F = new Set<Feature>(['hoops', 'cateye', 'braid', 'headscarf']);
const ONLY_M = new Set<Feature>([
  'fullbeard',
  'handlebar',
  'goatee',
  'sideburns',
  'stubble',
  'flatcap',
]);
const NEEDS_HAIR = new Set<Feature>(['streak', 'dyed', 'braid', 'topknot', 'headband']);

export const SKIN = ['#f6dcc4', '#eec5a2', '#dba67c', '#c08657', '#9a643c', '#744628', '#53311c'];
export const HAIR: Record<HairColor, string> = {
  black: '#1c1714',
  dark: '#3b2a1f',
  brown: '#6b4426',
  chestnut: '#7d3f22',
  auburn: '#a04a26',
  blond: '#d4ad62',
  platinum: '#ece0c2',
  gray: '#a6a29c',
  white: '#eceae6',
};
export const EYES = ['#5a3a22', '#3d2817', '#6d5a2e', '#4f7a8f', '#5d7d4f', '#7b8590'];
export const SHIRTS = [
  '#4b6584',
  '#8e4957',
  '#5b7f4a',
  '#a8823a',
  '#6a5a96',
  '#2f6f6f',
  '#b3613f',
  '#444d5c',
];
const DYES = ['#2f9e98', '#c4518a', '#7b5cc4', '#d9662b'];

export interface Face {
  /** Stable id within its set, also used to keep SVG ids unique. */
  id: string;
  pres: Presentation;
  age: number;
  skin: number;
  hair: HairColor;
  /** A dyed hair color, when the face has the `dyed` feature. */
  dye?: string;
  style: HairStyle;
  eye: string;
  shirt: string;
  shape: Record<Dim, number>;
  features: Feature[];
}

interface Extra extends Rng {
  gauss(): number;
  chance(p: number): boolean;
  shuffle<T>(items: readonly T[]): T[];
}

function extend(rng: Rng): Extra {
  return {
    ...rng,
    // Sum of four uniforms, scaled to unit variance: close enough to normal and bounded.
    gauss: () => (rng.next() + rng.next() + rng.next() + rng.next() - 2) / 0.577,
    chance: (p) => rng.next() < p,
    shuffle: (items) => {
      const bag = [...items];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = rng.int(0, i);
        [bag[i], bag[j]] = [bag[j] as (typeof bag)[number], bag[i] as (typeof bag)[number]];
      }
      return bag;
    },
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** One face without features; the set builder adds those. */
export function baseFace(seed: string): Face {
  const r = extend(createRng(`face:v1:${seed}`));
  const pres: Presentation = r.pick(['f', 'm']);
  const age = r.pick([28, 35, 42, 50, 58, 66, 74]);
  const skin = r.int(0, SKIN.length - 1);
  let hair: HairColor = r.pick([
    'black',
    'black',
    'dark',
    'dark',
    'brown',
    'chestnut',
    'auburn',
    'blond',
    'platinum',
  ]);
  if (age >= 58) hair = r.pick<HairColor>(['gray', 'white', 'gray', hair]);
  const eye = r.pick(EYES);
  const shape = {} as Record<Dim, number>;
  for (const d of DIMS) shape[d] = clamp(r.gauss(), -1.5, 1.5);
  // Presentation rules so a face reads the way its name does.
  if (pres === 'f') {
    shape.jaw = Math.min(shape.jaw, 0) * 0.6 - 0.6;
    shape.chin = Math.min(shape.chin, 0.4);
    shape.browT = Math.min(shape.browT, 0) - 0.3;
    shape.lipF = Math.max(shape.lipF, 0) + 0.3;
    shape.noseW = Math.min(shape.noseW, 0.3);
    shape.w = Math.min(shape.w, 0.6);
  } else {
    shape.jaw = Math.max(shape.jaw, -0.2) + 0.3;
    shape.browT = Math.max(shape.browT, -0.2) + 0.3;
    shape.lipF = Math.min(shape.lipF, 0.6);
  }
  for (const d of DIMS) shape[d] = clamp(shape[d], -1.5, 1.5);
  const style: HairStyle =
    pres === 'f'
      ? r.pick(['long', 'bob', 'pony', 'curly', 'long', 'bun'])
      : r.pick(['short', 'side', 'bald', 'short', 'buzz', 'swept', 'short']);
  return {
    id: (hashString(seed) % 1e8).toString(36),
    pres,
    age,
    skin,
    hair,
    style,
    eye,
    shirt: r.pick(SHIRTS),
    shape,
    features: [],
  };
}

/** How different two faces look: shape distance plus weights for what is seen at a glance. */
export function faceDistance(a: Face, b: Face): number {
  let d = 0;
  for (const k of DIMS) d += (a.shape[k] - b.shape[k]) ** 2;
  d += a.style === b.style ? 0 : 4;
  d += a.hair === b.hair ? 0 : 3;
  d += Math.abs(a.skin - b.skin) * 0.8;
  d += Math.abs(a.age - b.age) / 10;
  d += a.pres === b.pres ? 0 : 1;
  return Math.sqrt(d);
}

/** Candidates looked at for each set; more spreads the set further apart. */
export const POOL = 120;

/**
 * A study set of `n` faces: farthest-point picks from a pool, then two features per face from
 * different groups, never repeating a feature within the set.
 */
export function faceSet(seed: string, n: number): Face[] {
  const candidates = Array.from({ length: POOL }, (_, i) => baseFace(`${seed}:${i}`));
  const out: Face[] = [candidates[0] as Face];
  while (out.length < n) {
    let best = candidates[0] as Face;
    let bestDistance = -1;
    for (const c of candidates) {
      if (out.includes(c)) continue;
      const d = Math.min(...out.map((o) => faceDistance(o, c)));
      if (d > bestDistance) {
        bestDistance = d;
        best = c;
      }
    }
    out.push(best);
  }
  const r = extend(createRng(`faceset:v1:${seed}`));
  const used = new Set<Feature>();
  for (const face of out) {
    const groups = r.shuffle(
      (Object.keys(FEATURES) as FeatureGroup[]).filter((g) => g !== 'beard' || face.pres === 'm'),
    );
    const picked: { g: FeatureGroup; f: Feature }[] = [];
    for (const g of groups) {
      if (picked.length >= 2) break;
      // A hat hides the hair, so hat and hair features never go together.
      if (picked.some((p) => (p.g === 'head' && g === 'hair') || (p.g === 'hair' && g === 'head')))
        continue;
      const options = r
        .shuffle<Feature>(FEATURES[g])
        .filter(
          (f) =>
            !used.has(f) &&
            !(face.pres === 'm' && ONLY_F.has(f)) &&
            !(face.pres === 'f' && ONLY_M.has(f)) &&
            !(face.style === 'bald' && NEEDS_HAIR.has(f)),
        );
      const f = options[0];
      if (f) {
        picked.push({ g, f });
        used.add(f);
      }
    }
    face.features = picked.map((p) => p.f);
    if (face.features.includes('afro')) face.style = 'afro';
    if (face.features.includes('braid')) face.style = 'long';
    if (face.features.includes('topknot')) face.style = 'bun';
    if (face.features.includes('dyed')) face.dye = r.pick(DYES);
  }
  return out;
}

/** Shape measures in drawing units (a 200 by 200 box). Only the features are exaggerated, never the head or body size. */
export interface Geometry {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  top: number;
  outline: [number, number][];
  chinY: number;
  ey: number;
  ex: number;
  ew: number;
  eh: number;
  tilt: number;
  by: number;
  bt: number;
  ba: number;
  nw: number;
  ny: number;
  my: number;
  mw: number;
  lf: number;
  hairline: number;
  earS: number;
  noseB: number;
}

/** How far features are pushed away from the average face (a gentle caricature). */
export const EXAGGERATION = 1.3;

export function geometry(face: Face): Geometry {
  const s = face.shape;
  const p = {} as Record<Dim, number>;
  for (const d of DIMS) p[d] = s[d] * EXAGGERATION;
  const cx = 100;
  const cy = 96;
  // Head size varies a little and is not exaggerated, so no face looks oversized.
  const rx = 40 + 2.5 * s.w;
  const ry = 52 + 2.5 * s.h;
  const top = cy - ry;
  const jawW = rx * (0.74 + 0.08 * p.jaw);
  const chinY = cy + ry * (1 + 0.04 * clamp(p.chin, -1.5, 1.5));
  const cheekW = rx + 2.5 * p.cheek;
  const sag = Math.max(0, (face.age - 45) / 30);
  const outline: [number, number][] = [
    [cx, top],
    [cx + rx * 0.72, top + ry * 0.12],
    [cx + rx * 0.98, cy - ry * 0.35],
    [cx + cheekW, cy + ry * 0.1],
    [cx + jawW, cy + ry * (0.62 + 0.04 * sag)],
    [cx + rx * 0.36, chinY - ry * 0.05],
    [cx, chinY],
    [cx - rx * 0.36, chinY - ry * 0.05],
    [cx - jawW, cy + ry * (0.62 + 0.04 * sag)],
    [cx - cheekW, cy + ry * 0.1],
    [cx - rx * 0.98, cy - ry * 0.35],
    [cx - rx * 0.72, top + ry * 0.12],
  ];
  const ey = cy + 2 - p.fore * 1.5;
  const ny = ey + 22 + 4 * p.noseL;
  return {
    cx,
    cy,
    rx,
    ry,
    top,
    outline,
    chinY,
    ey,
    ex: rx * (0.41 + 0.04 * p.eyeD),
    ew: 11 + 1.5 * p.eyeS,
    eh: 5.2 + 0.9 * p.eyeS,
    tilt: p.eyeT * 1.3,
    by: ey - 13 - 2.4 * p.browH,
    bt: Math.max(1.8, 2.6 + 1.3 * p.browT),
    ba: 3 + 2 * p.browA,
    nw: 7 + 2 * p.noseW,
    ny,
    my: ny + 10 + 1.5 * p.h - sag * 1.5,
    mw: 16 + 2.6 * p.mouthW,
    lf: Math.max(2.4, 3.6 + 1.2 * p.lipF),
    hairline: top + ry * (0.28 + 0.06 * p.fore),
    earS: 1 + 0.1 * p.earS,
    noseB: p.noseB,
  };
}
