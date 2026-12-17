// Draws a generated face as SVG markup: ink outlines on a warm card, flat colors. Pure string
// building, so it runs anywhere and the same face always gives the same markup.

import { createRng } from './rng.ts';
import { geometry, HAIR, SKIN, type Face, type Geometry } from './faces.ts';

/** The part of the 200 by 200 drawing box a face fills. */
export const FACE_VIEWBOX = '16 22 168 168';

const r1 = (n: number) => Math.round(n * 10) / 10;

/** A smooth closed path through the points (Catmull-Rom turned into cubic Bezier curves). */
export function smoothPath(points: readonly (readonly [number, number])[], tension = 1): string {
  const n = points.length;
  const at = (i: number) => points[((i % n) + n) % n] as readonly [number, number];
  let d = `M${r1(at(0)[0])},${r1(at(0)[1])}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + ((p2[0] - p0[0]) / 6) * tension, p1[1] + ((p2[1] - p0[1]) / 6) * tension];
    const c2 = [p2[0] - ((p3[0] - p1[0]) / 6) * tension, p2[1] - ((p3[1] - p1[1]) / 6) * tension];
    d += ` C${r1(c1[0] as number)},${r1(c1[1] as number)} ${r1(c2[0] as number)},${r1(c2[1] as number)} ${r1(p2[0])},${r1(p2[1])}`;
  }
  return `${d}Z`;
}

function mix(a: string, b: string, t: number): string {
  const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = parse(a);
  const y = parse(b);
  return `#${x
    .map((v, i) =>
      Math.round(v + ((y[i] as number) - v) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}
const shade = (c: string, t: number) => mix(c, '#000000', t);

const INK = '#26201b';
const CARD = '#f1e6cf';
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const THIN = `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
/** Shoulders keep one size for every face. */
const SHOULDER = 76;

interface Hair {
  cap: string;
  back: string;
  extra: string;
}

function hairShapes(face: Face, g: Geometry): Hair {
  const { cx, cy, rx, ry, top, hairline } = g;
  const style = face.style;
  const curly = style === 'curly';
  const vol = curly ? 12 : style === 'bun' ? 4 : 8;
  const cap: [number, number][] = [];
  for (let a = 180; a <= 360; a += 10) {
    const rad = (a * Math.PI) / 180;
    const bump = curly ? Math.sin(a * 0.9) * 3 + 3 : 0;
    cap.push([
      cx + Math.cos(rad) * (rx + vol + bump),
      cy - ry * 0.18 + Math.sin(rad) * (ry * 0.86 + vol + bump),
    ]);
  }
  const part = style === 'side' || style === 'swept' ? cx - rx * 0.35 : cx;
  const fringe = style === 'swept' ? ry * 0.12 : 0;
  cap.push(
    [cx + rx * 0.96, cy - ry * 0.15],
    [cx + rx * 0.7, hairline + 2],
    [part + rx * 0.2, hairline - 2 + fringe],
    [part, hairline - 4],
    [part - rx * 0.3, hairline + fringe * 1.3],
    [cx - rx * 0.75, hairline + 3],
    [cx - rx * 0.96, cy - ry * 0.15],
  );
  const len = style === 'long' || (curly && face.pres === 'f') ? 1.25 : style === 'bob' ? 0.55 : 0;
  const back = len
    ? smoothPath([
        [cx - rx - vol, cy - ry * 0.3],
        [cx - rx - vol - 3, cy + ry * len * 0.6],
        [cx - rx - 2, cy + ry * len + 10],
        [cx, cy + ry * len + 14],
        [cx + rx + 2, cy + ry * len + 10],
        [cx + rx + vol + 3, cy + ry * len * 0.6],
        [cx + rx + vol, cy - ry * 0.3],
        [cx, top - vol],
      ])
    : '';
  let extra = '';
  if (style === 'bun') extra = `<circle cx="${cx}" cy="${r1(top - 12)}" r="15"/>`;
  if (style === 'pony')
    extra = `<path d="${smoothPath([
      [cx + rx * 0.6, top + 8],
      [cx + rx + 18, top + 20],
      [cx + rx + 16, cy + 30],
      [cx + rx + 6, cy + 40],
      [cx + rx + 6, cy],
      [cx + rx * 0.8, top + 20],
    ])}"/>`;
  if (style === 'bald') return { cap: '', back: '', extra: '' };
  return { cap: smoothPath(cap, 0.9), back, extra };
}

/** SVG markup (without the outer element) for one face. `key` keeps ids unique on the page. */
export function drawFace(face: Face, key: string): string {
  const g = geometry(face);
  const { cx, cy, rx, ry, top } = g;
  const id = `${key}${face.id}`;
  const has = (f: string) => (face.features as string[]).includes(f);
  const skin = SKIN[face.skin] as string;
  const hair = face.dye ?? HAIR[face.hair];
  const head = smoothPath(g.outline);
  const covered = has('beanie') || has('headscarf') || has('flatcap') || has('beret');
  const h = hairShapes(face, g);
  let s = `<rect x="16" y="22" width="168" height="168" rx="34" fill="${CARD}"/>`;

  // Hair behind the head.
  if (face.style === 'afro' && !has('headscarf')) {
    const pts: [number, number][] = [];
    for (let a = 0; a < 360; a += 12) {
      const rr = rx + 18 + (a % 24 ? 3 : -2);
      pts.push([
        cx + Math.cos((a * Math.PI) / 180) * rr,
        cy - 14 + Math.sin((a * Math.PI) / 180) * (ry + 10),
      ]);
    }
    s += `<path d="${smoothPath(pts)}" fill="${hair}" ${LINE}/>`;
  } else if (!covered) {
    if (h.back) s += `<path d="${h.back}" fill="${hair}" ${LINE}/>`;
    if (h.extra) s += `<g fill="${hair}" ${LINE}>${h.extra}</g>`;
  }

  // Shoulders, neck and what is worn there.
  const sy = cy + ry;
  const torso = `M${cx - SHOULDER},212 C${cx - SHOULDER + 4},${r1(sy + 18)} ${cx - 28},${r1(sy + 8)} ${cx - 18},${r1(sy + 2)} L${cx + 18},${r1(sy + 2)} C${cx + 28},${r1(sy + 8)} ${cx + SHOULDER - 4},${r1(sy + 18)} ${cx + SHOULDER},212Z`;
  s += `<path d="${torso}" fill="${face.shirt}"/>`;
  if (has('stripes')) {
    s += `<clipPath id="ts${id}"><path d="${torso}"/></clipPath><g clip-path="url(#ts${id})">`;
    for (let y = sy + 12; y < 212; y += 9)
      s += `<path d="M${cx - SHOULDER},${r1(y)} L${cx + SHOULDER},${r1(y)}" stroke="#fff" stroke-opacity=".6" stroke-width="3.6"/>`;
    s += `</g>`;
  }
  s += `<path d="${torso}" fill="none" ${LINE}/>`;
  if (has('collar'))
    s += `<path d="M${cx - 17},${r1(sy + 3)} L${cx - 6},${r1(sy + 20)} L${cx - 24},${r1(sy + 14)}Z M${cx + 17},${r1(sy + 3)} L${cx + 6},${r1(sy + 20)} L${cx + 24},${r1(sy + 14)}Z" fill="#fff" ${THIN}/>`;
  if (has('turtleneck'))
    s += `<path d="M${cx - 19},${r1(g.chinY - 8)} L${cx + 19},${r1(g.chinY - 8)} L${cx + 21},${r1(sy + 16)} Q${cx},${r1(sy + 24)} ${cx - 21},${r1(sy + 16)}Z" fill="${shade(face.shirt, 0.15)}" ${LINE}/><path d="M${cx - 19},${r1(g.chinY + 2)} h38 M${cx - 20},${r1(g.chinY + 8)} h40" ${THIN} stroke-opacity=".45"/>`;
  else
    s += `<path d="M${cx - 15},${r1(g.chinY - 26)} L${cx - 16},${r1(sy + 6)} Q${cx},${r1(sy + 16)} ${cx + 16},${r1(sy + 6)} L${cx + 15},${r1(g.chinY - 26)}Z" fill="${skin}" ${LINE}/>`;
  if (has('scarf'))
    s += `<path d="M${cx - 28},${r1(sy)} Q${cx},${r1(sy + 16)} ${cx + 28},${r1(sy)} L${cx + 30},${r1(sy + 12)} Q${cx},${r1(sy + 28)} ${cx - 30},${r1(sy + 12)}Z" fill="#c0392b" ${LINE}/><path d="M${cx + 12},${r1(sy + 16)} l6,34 l12,-3 l-6,-32Z" fill="#c0392b" ${LINE}/><path d="M${cx - 18},${r1(sy + 10)} l3,6 M${cx - 6},${r1(sy + 14)} l3,6 M${cx + 6},${r1(sy + 14)} l3,6" stroke="#f3d35a" stroke-width="3"/>`;
  if (has('pendant'))
    s += `<path d="M${cx - 15},${r1(sy + 3)} Q${cx},${r1(sy + 26)} ${cx + 15},${r1(sy + 3)}" fill="none" stroke="#c9a23c" stroke-width="2"/><circle cx="${cx}" cy="${r1(sy + 24)}" r="5.5" fill="#2f9e98" stroke="#c9a23c" stroke-width="2"/>`;
  if (has('bowtie'))
    s += `<path d="M${cx},${r1(sy + 10)} L${cx - 15},${r1(sy + 2)} L${cx - 15},${r1(sy + 18)}Z M${cx},${r1(sy + 10)} L${cx + 15},${r1(sy + 2)} L${cx + 15},${r1(sy + 18)}Z" fill="#b8323a" ${THIN}/><circle cx="${cx}" cy="${r1(sy + 10)}" r="3.4" fill="#8c2028" ${THIN}/>`;

  // Ears.
  const es = g.earS * (has('bigears') ? 1.3 : 1);
  for (const sgn of [-1, 1])
    s += `<ellipse cx="${r1(cx + sgn * (rx - 1))}" cy="${r1(g.ey + 7)}" rx="${r1(7.5 * es)}" ry="${r1(11.5 * es)}" fill="${skin}" ${LINE}/><path d="M${r1(cx + sgn * (rx + 1))},${r1(g.ey + 1)} q${sgn * 3},6 0,12" ${THIN} fill="none" stroke-opacity=".5"/>`;
  if (has('hoops'))
    for (const sgn of [-1, 1])
      s += `<circle cx="${r1(cx + sgn * (rx + 1))}" cy="${r1(g.ey + 26)}" r="8" fill="none" stroke="#c9a23c" stroke-width="3.2"/>`;

  // Head, with what sits on the skin clipped to it.
  s += `<path d="${head}" fill="${skin}"/><clipPath id="hc${id}"><path d="${head}"/></clipPath><g clip-path="url(#hc${id})">`;
  if (has('stubble'))
    s += `<path d="M${cx - rx},${r1(g.ny - 4)} Q${cx},${r1(g.my - 8)} ${r1(cx + rx)},${r1(g.ny - 4)} L${r1(cx + rx)},${r1(g.chinY + 6)} L${r1(cx - rx)},${r1(g.chinY + 6)}Z" fill="${hair}" opacity=".3"/>`;
  if (has('fullbeard'))
    s += `<path d="M${r1(cx - rx - 4)},${r1(g.ey + 12)} Q${r1(cx - rx * 0.55)},${r1(g.my + 2)} ${cx},${r1(g.my)} Q${r1(cx + rx * 0.55)},${r1(g.my + 2)} ${r1(cx + rx + 4)},${r1(g.ey + 12)} L${r1(cx + rx + 4)},${r1(g.chinY + 12)} L${r1(cx - rx - 4)},${r1(g.chinY + 12)}Z" fill="${hair}"/>`;
  if (has('sideburns'))
    s += `<path d="M${r1(cx - rx - 2)},${r1(g.ey - 12)} L${r1(cx - rx + 10)},${r1(g.ey - 12)} L${r1(cx - rx + 9)},${r1(g.ny + 4)} L${r1(cx - rx + 1)},${r1(g.ny + 2)}Z M${r1(cx + rx + 2)},${r1(g.ey - 12)} L${r1(cx + rx - 10)},${r1(g.ey - 12)} L${r1(cx + rx - 9)},${r1(g.ny + 4)} L${r1(cx + rx - 1)},${r1(g.ny + 2)}Z" fill="${hair}"/>`;
  if (has('dimples'))
    s += `<circle cx="${r1(cx - rx * 0.55)}" cy="${r1(g.ny + 2)}" r="8" fill="#e0706a" opacity=".22"/><circle cx="${r1(cx + rx * 0.55)}" cy="${r1(g.ny + 2)}" r="8" fill="#e0706a" opacity=".22"/>`;
  s += `</g><path d="${head}" fill="none" ${LINE}/>`;
  if (has('fullbeard'))
    s += `<path d="M${r1(cx - rx + 2)},${r1(g.ny + 6)} Q${r1(cx - rx + 4)},${r1(g.chinY + 14)} ${cx},${r1(g.chinY + 16)} Q${r1(cx + rx - 4)},${r1(g.chinY + 14)} ${r1(cx + rx - 2)},${r1(g.ny + 6)}" fill="${hair}" ${LINE}/>`;
  if (face.age >= 58)
    s += `<path d="M${cx - 14},${r1(top + ry * 0.32)} q14,-4 28,0 M${cx - 10},${r1(top + ry * 0.42)} q10,-3 20,0 M${r1(cx - g.nw - 7)},${r1(g.ny - 3)} Q${r1(cx - g.nw - 11)},${r1(g.my - 6)} ${r1(cx - g.mw - 7)},${r1(g.my - 2)} M${r1(cx + g.nw + 7)},${r1(g.ny - 3)} Q${r1(cx + g.nw + 11)},${r1(g.my - 6)} ${r1(cx + g.mw + 7)},${r1(g.my - 2)}" stroke="${INK}" stroke-opacity=".25" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;

  // Hair on top, or what is worn on the head.
  if (!covered) {
    if (face.style === 'bald')
      s += `<path d="M${r1(cx - rx - 2)},${r1(g.ey + 2)} Q${r1(cx - rx - 4)},${r1(g.ey - 20)} ${r1(cx - rx + 9)},${r1(g.ey - 28)} L${r1(cx - rx + 6)},${r1(g.ey + 4)}Z M${r1(cx + rx + 2)},${r1(g.ey + 2)} Q${r1(cx + rx + 4)},${r1(g.ey - 20)} ${r1(cx + rx - 9)},${r1(g.ey - 28)} L${r1(cx + rx - 6)},${r1(g.ey + 4)}Z" fill="${hair}" ${THIN}/><path d="M${cx - 12},${r1(top + 8)} q9,-5 18,0" stroke="#fff" stroke-opacity=".75" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
    else if (h.cap)
      s += `<path d="${h.cap}" fill="${hair}" ${LINE}${face.style === 'buzz' ? ' fill-opacity=".55"' : ''}/>`;
    if (has('streak')) {
      const light = ['platinum', 'white', 'gray', 'blond'].includes(face.hair);
      s += `<path d="M${r1(cx - rx * 0.3)},${r1(top - 6)} Q${r1(cx - rx * 0.15)},${r1(top + ry * 0.15)} ${r1(cx - rx * 0.45)},${r1(g.hairline + 4)}" stroke="${light ? '#c4518a' : '#f4f1ea'}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    }
    if (has('braid')) {
      const braid = `M${r1(cx + rx + 4)},${r1(g.ey)} Q${r1(cx + rx + 22)},${r1(g.ey + 46)} ${r1(cx + rx + 14)},${r1(g.ey + 90)}`;
      s += `<path d="${braid}" stroke="${INK}" stroke-width="17" fill="none" stroke-linecap="round"/><path d="${braid}" stroke="${hair}" stroke-width="12" fill="none" stroke-linecap="round"/>`;
      for (let i = 0; i < 6; i++)
        s += `<path d="M${r1(cx + rx + 9 + i * 1.6)},${r1(g.ey + 10 + i * 14)} l8,5" ${THIN}/>`;
    }
    if (has('headband'))
      s += `<path d="M${r1(cx - rx - 4)},${r1(g.hairline + 2)} Q${cx},${r1(top - 12)} ${r1(cx + rx + 4)},${r1(g.hairline + 2)}" stroke="#e0b12f" stroke-width="8" fill="none"/>`;
  } else {
    const ht = top - 10;
    if (has('beanie'))
      s += `<path d="M${r1(cx - rx - 5)},${r1(g.hairline + 6)} Q${r1(cx - rx - 4)},${r1(ht - 14)} ${cx},${r1(ht - 16)} Q${r1(cx + rx + 4)},${r1(ht - 14)} ${r1(cx + rx + 5)},${r1(g.hairline + 6)}Z" fill="#2f7d6d" ${LINE}/><rect x="${r1(cx - rx - 7)}" y="${r1(g.hairline - 8)}" width="${r1(2 * rx + 14)}" height="14" rx="5" fill="#25695b" ${LINE}/><circle cx="${cx}" cy="${r1(ht - 20)}" r="8" fill="${CARD}" ${LINE}/>`;
    if (has('flatcap'))
      s += `<path d="M${r1(cx - rx - 4)},${r1(g.hairline + 4)} Q${r1(cx - rx - 2)},${r1(ht - 6)} ${cx + 6},${r1(ht - 6)} Q${r1(cx + rx + 6)},${r1(ht - 4)} ${r1(cx + rx + 4)},${r1(g.hairline)} Q${r1(cx + rx + 20)},${r1(g.hairline + 6)} ${r1(cx + rx + 10)},${r1(g.hairline + 10)} L${r1(cx - rx - 4)},${r1(g.hairline + 8)}Z" fill="#7a6a52" ${LINE}/><path d="M${r1(cx - rx)},${r1(ht + 12)} h${r1(2 * rx)}" ${THIN} stroke-opacity=".4"/>`;
    if (has('beret'))
      s += `<path d="${smoothPath([
        [cx - rx - 8, g.hairline + 2],
        [cx - rx + 2, ht - 6],
        [cx + 12, ht - 12],
        [cx + rx + 16, ht - 2],
        [cx + rx + 6, g.hairline + 2],
      ])}" fill="#b23b48" ${LINE}/><path d="M${cx + 10},${r1(ht - 12)} l3,-8" ${LINE}/>`;
    if (has('headscarf'))
      s += `<path d="M${r1(cx - rx - 9)},${r1(g.ey + 18)} C${r1(cx - rx - 16)},${r1(ht - 12)} ${r1(cx + rx + 16)},${r1(ht - 12)} ${r1(cx + rx + 9)},${r1(g.ey + 18)} L${r1(cx + rx - 3)},${r1(g.ey + 18)} C${r1(cx + rx)},${r1(top + 16)} ${r1(cx - rx)},${r1(top + 16)} ${r1(cx - rx + 3)},${r1(g.ey + 18)}Z" fill="#6b4b9a" ${LINE}/><path d="M${r1(cx - rx - 6)},${r1(g.ey - 6)} q9,9 0,18" stroke="#f3d35a" stroke-width="2.6" fill="none"/>`;
  }

  // Brows.
  const brow = ['gray', 'white', 'platinum'].includes(face.hair)
    ? '#77716a'
    : face.dye
      ? HAIR.dark
      : shade(HAIR[face.hair], 0.05);
  const bt = has('bushy') ? g.bt * 2.1 : g.bt;
  for (const sgn of [-1, 1]) {
    const x0 = r1(cx + sgn * (g.ex - g.ew - 2));
    const x1 = r1(cx + sgn * (g.ex + g.ew + 2));
    const mx = r1(cx + sgn * g.ex);
    s += `<path d="M${x0},${r1(g.by + 1)} Q${mx},${r1(g.by - g.ba)} ${x1},${r1(g.by + 2)} L${x1},${r1(g.by + 2 + bt * 0.6)} Q${mx},${r1(g.by - g.ba + bt)} ${x0},${r1(g.by + 1 + bt)}Z" fill="${brow}"/>`;
  }
  if (has('scar'))
    s += `<path d="M${r1(cx + g.ex + 3)},${r1(g.by - 6)} l-4,14" stroke="${skin}" stroke-width="4"/><path d="M${r1(cx + g.ex + 3)},${r1(g.by - 7)} l-5,17" stroke="#a5483f" stroke-opacity=".55" stroke-width="1.4"/>`;

  // Eyes.
  for (const sgn of [-1, 1]) {
    const x = cx + sgn * g.ex;
    const y = g.ey;
    const tl = sgn * g.tilt;
    const almond = `M${r1(x - g.ew)},${r1(y + tl)} Q${r1(x)},${r1(y - g.eh * 1.7)} ${r1(x + g.ew)},${r1(y - tl)} Q${r1(x)},${r1(y + g.eh * 1.3)} ${r1(x - g.ew)},${r1(y + tl)}Z`;
    s += `<clipPath id="e${sgn}${id}"><path d="${almond}"/></clipPath><path d="${almond}" fill="#fff"/><g clip-path="url(#e${sgn}${id})"><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(g.eh)}" fill="${face.eye}"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(g.eh * 0.48)}" fill="${INK}"/><circle cx="${r1(x + 1.6)}" cy="${r1(y - 1.8)}" r="1.4" fill="#fff"/></g><path d="${almond}" fill="none" ${THIN}/><path d="M${r1(x - g.ew)},${r1(y + tl)} Q${r1(x)},${r1(y - g.eh * 1.7)} ${r1(x + g.ew)},${r1(y - tl)}" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`;
    if (face.age >= 58)
      s += `<path d="M${r1(x + sgn * (g.ew + 2))},${r1(y)} l${sgn * 5},2 M${r1(x + sgn * (g.ew + 1))},${r1(y + 3)} l${sgn * 5},4" ${THIN} stroke-opacity=".35"/>`;
  }

  // Nose.
  s += `<path d="M${cx - 1},${r1(g.ey + 5)} Q${r1(cx + g.nw * 0.55 + g.noseB * 2.5)},${r1(g.ny - 10)} ${r1(cx + g.nw * 0.85)},${r1(g.ny - 1)} Q${r1(cx + g.nw)},${r1(g.ny + 3)} ${r1(cx + g.nw * 0.4)},${r1(g.ny + 3)} Q${cx},${r1(g.ny + 5)} ${r1(cx - g.nw * 0.4)},${r1(g.ny + 3)} Q${r1(cx - g.nw)},${r1(g.ny + 3)} ${r1(cx - g.nw * 0.85)},${r1(g.ny - 1)}" fill="none" ${THIN}/>`;
  if (has('freckles')) {
    const r = createRng(`freckles:${face.id}`);
    for (let i = 0; i < 22; i++) {
      const sgn = i % 2 ? 1 : -1;
      s += `<circle cx="${r1(cx + sgn * (6 + r.next() * (rx * 0.62 - 6)))}" cy="${r1(g.ny - (r.next() * 16 - 4))}" r="1.4" fill="#9c5a34"/>`;
    }
  }
  if (has('mole'))
    s += `<circle cx="${r1(cx + rx * 0.42)}" cy="${r1(g.my - 4)}" r="2.6" fill="#40281c"/>`;
  if (has('handlebar'))
    s += `<path d="M${cx},${r1(g.my - 6)} Q${cx - 12},${r1(g.my - 9)} ${cx - 20},${r1(g.my - 1)} Q${cx - 24},${r1(g.my - 6)} ${cx - 19},${r1(g.my - 12)} M${cx},${r1(g.my - 6)} Q${cx + 12},${r1(g.my - 9)} ${cx + 20},${r1(g.my - 1)} Q${cx + 24},${r1(g.my - 6)} ${cx + 19},${r1(g.my - 12)}" stroke="${hair}" stroke-width="5.5" fill="none" stroke-linecap="round"/>`;
  if (has('goatee'))
    s += `<path d="M${cx - 9},${r1(g.my + 7)} Q${cx},${r1(g.chinY + 10)} ${cx + 9},${r1(g.my + 7)} Q${cx},${r1(g.my + 11)} ${cx - 9},${r1(g.my + 7)}Z" fill="${hair}" ${THIN}/>`;

  // Mouth.
  const lip = mix(skin, '#c9615a', 0.55);
  const mw = r1(g.mw);
  if (has('gap'))
    s += `<path d="M${r1(cx - g.mw)},${r1(g.my)} Q${cx},${r1(g.my + 14)} ${r1(cx + g.mw)},${r1(g.my)}Z" fill="#fff" ${THIN}/><path d="M${cx},${r1(g.my + 0.5)} v6.5" stroke="${INK}" stroke-width="2.6"/>`;
  else if (face.pres === 'f' || face.age < 45)
    s += `<path d="M${r1(cx - mw)},${r1(g.my)} Q${cx - 4},${r1(g.my - g.lf)} ${cx},${r1(g.my - g.lf * 0.4)} Q${cx + 4},${r1(g.my - g.lf)} ${r1(cx + mw)},${r1(g.my)} Q${cx},${r1(g.my + g.lf * 1.7)} ${r1(cx - mw)},${r1(g.my)}Z" fill="${lip}" stroke="${shade(lip, 0.45)}" stroke-width="1.6" stroke-linejoin="round"/><path d="M${r1(cx - mw)},${r1(g.my)} Q${cx},${r1(g.my + 2.5)} ${r1(cx + mw)},${r1(g.my)}" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  else
    s += `<path d="M${r1(cx - mw)},${r1(g.my)} Q${cx},${r1(g.my + 5)} ${r1(cx + mw)},${r1(g.my)}" ${LINE} fill="none"/>`;
  if (has('dimples'))
    s += `<path d="M${r1(cx - g.mw - 5)},${r1(g.my - 3)} q-2,4 0,8 M${r1(cx + g.mw + 5)},${r1(g.my - 3)} q2,4 0,8" ${THIN} fill="none"/>`;

  // Eyewear.
  const bridge = (c: string, w: number) =>
    `<path d="M${r1(cx - g.ex + g.ew + 3)},${r1(g.ey - 2)} Q${cx},${r1(g.ey - 7)} ${r1(cx + g.ex - g.ew - 3)},${r1(g.ey - 2)}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
  const frames = (c: string, w: number, pad: number, rad: number) => {
    let o = '';
    for (const sgn of [-1, 1])
      o += `<rect x="${r1(cx + sgn * g.ex - g.ew - pad)}" y="${r1(g.ey - g.eh - pad - 2)}" width="${r1(2 * g.ew + 2 * pad)}" height="${r1(2 * g.eh + 2 * pad + 4)}" rx="${rad}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
    return o + bridge(c, w);
  };
  if (has('bigframes')) s += frames('#c0392b', 5, 6, 6);
  if (has('thickblack')) s += frames('#141414', 4.6, 5, 3);
  if (has('roundgold')) {
    for (const sgn of [-1, 1])
      s += `<circle cx="${r1(cx + sgn * g.ex)}" cy="${r1(g.ey)}" r="${r1(g.ew + 3)}" fill="none" stroke="#c9a23c" stroke-width="2.4"/>`;
    s += bridge('#c9a23c', 2.4);
  }
  if (has('cateye')) {
    for (const sgn of [-1, 1]) {
      const x = cx + sgn * g.ex;
      const o = sgn * (g.ew + 7);
      const i = -sgn * (g.ew + 3);
      s += `<path d="M${r1(x + o)},${r1(g.ey - g.eh - 7)} Q${r1(x)},${r1(g.ey - g.eh - 6)} ${r1(x + i)},${r1(g.ey - 3)} Q${r1(x + i)},${r1(g.ey + g.eh + 6)} ${r1(x)},${r1(g.ey + g.eh + 6)} Q${r1(x + o * 0.9)},${r1(g.ey + g.eh + 5)} ${r1(x + o)},${r1(g.ey - g.eh - 7)}Z" fill="none" stroke="#1c1714" stroke-width="4"/>`;
    }
    s += bridge('#1c1714', 4);
  }
  return s;
}
