// Trail Making: tap scattered circles in order as fast as you can. Part A is numbers 1 to 15.
// Part B switches between two sets, without letters so it works in any language: every number
// from 1 to 8 appears once in a circle and once in a square, and the trail goes 1 circle,
// 1 square, 2 circle, 2 square and so on. Layouts follow from the seed.

import { createRng } from './rng.ts';

export type Part = 'A' | 'B';
export type Shape = 'circle' | 'square';

export interface Node {
  id: string;
  label: number;
  shape: Shape;
  /** Center in percent of the board. */
  x: number;
  y: number;
}

export interface Trail {
  part: Part;
  nodes: Node[];
  /** Node ids in the order to tap. */
  order: string[];
}

export const A_COUNT = 15;
export const B_NUMBERS = 8;
/** Smallest distance between two centers, in percent of the board. */
export const MIN_GAP = 17;
const MARGIN = 9;

function layout(count: number, seed: string): { x: number; y: number }[] {
  // Best of many tries: keep the spread-out layout with the largest smallest gap.
  const r = createRng(`trails:v1:${count}:${seed}`);
  let best: { x: number; y: number }[] = [];
  let bestGap = -1;
  for (let attempt = 0; attempt < 60; attempt++) {
    const pts: { x: number; y: number }[] = [];
    let tries = 0;
    while (pts.length < count && tries < 4000) {
      tries++;
      const p = {
        x: MARGIN + r.next() * (100 - 2 * MARGIN),
        y: MARGIN + r.next() * (100 - 2 * MARGIN),
      };
      if (pts.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= MIN_GAP)) pts.push(p);
    }
    if (pts.length < count) continue;
    const gap = Math.min(
      ...pts.flatMap((a, i) => pts.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))),
    );
    if (gap > bestGap) {
      bestGap = gap;
      best = pts;
    }
    if (bestGap >= MIN_GAP) break;
  }
  return best.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));
}

export function makeTrail(part: Part, seed: string): Trail {
  if (part === 'A') {
    const pts = layout(A_COUNT, `A:${seed}`);
    const nodes = pts.map((p, i) => ({
      id: `a${i + 1}`,
      label: i + 1,
      shape: 'circle' as const,
      ...p,
    }));
    return { part, nodes, order: nodes.map((n) => n.id) };
  }
  const pts = layout(B_NUMBERS * 2, `B:${seed}`);
  const nodes: Node[] = [];
  const order: string[] = [];
  for (let n = 1; n <= B_NUMBERS; n++) {
    for (const shape of ['circle', 'square'] as const) {
      const p = pts[nodes.length] as { x: number; y: number };
      const id = `${shape[0]}${n}`;
      nodes.push({ id, label: n, shape, ...p });
      order.push(id);
    }
  }
  return { part, nodes, order };
}

/** Where a tap leaves the trail: the next step on a right tap, the same step on a wrong one. */
export function tapTrail(trail: Trail, step: number, id: string): { right: boolean; step: number } {
  const right = trail.order[step] === id;
  return { right, step: right ? step + 1 : step };
}
