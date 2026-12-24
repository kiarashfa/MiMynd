// The exercises on paper, besides Speed Math (math/paper.ts): what stands on a sheet and how a
// print is divided into pages. A sheet is rebuilt from its number and the options, so the number
// printed on it also finds its answers. Seeds start with "paper:", so no sheet gives away a daily
// puzzle.

import { makeRows, type Sequence } from './puzzle/pattern.ts';
import { makeSudoku, type Size, type Sudoku } from './puzzle/sudoku.ts';
import { makeTarget, solveTarget, type Step, type TargetPuzzle } from './puzzle/target.ts';
import { pickPassage, wordsPerMinute, type Passage, type PassageLength } from './reading.ts';
import { makeTrail, type Trail } from './trails.ts';

export const PAPER_IDS = [
  'speed-math',
  'sudoku',
  'pattern',
  'target',
  'trail-making',
  'read-aloud',
] as const;
export type PaperId = (typeof PAPER_IDS)[number];

/** Large print has fewer on a sheet. */
export const PER_SHEET = {
  sudoku: { normal: 4, large: 2 },
  pattern: { normal: 10, large: 8 },
  target: { normal: 8, large: 4 },
} as const;
export const perSheet = (id: keyof typeof PER_SHEET, large: boolean): number =>
  PER_SHEET[id][large ? 'large' : 'normal'];

export interface Numbered<T> {
  /** Four characters, printed on the sheet and above its answers. */
  number: string;
  items: T[];
}
export interface SolvedTarget extends TargetPuzzle {
  /** One way to reach it. */
  steps: Step[];
}

/** `count` different puzzles for one sheet. */
function different<T>(
  number: string,
  count: number,
  make: (seed: string) => T,
  key: (item: T) => string,
): Numbered<T> {
  const found = new Map<string, T>();
  for (let i = 0; found.size < count; i++) {
    const item = make(`paper:${number}:${i}`);
    if (!found.has(key(item))) found.set(key(item), item);
  }
  return { number, items: [...found.values()] };
}

export const sudokuSheet = (number: string, size: Size, large: boolean): Numbered<Sudoku> =>
  different(
    number,
    perSheet('sudoku', large),
    (seed) => makeSudoku(seed, size),
    (s) => s.puzzle.join(''),
  );

export const patternSheet = (
  number: string,
  hard: boolean,
  large: boolean,
): Numbered<Sequence> => ({
  number,
  items: makeRows(`paper:${number}`, hard, perSheet('pattern', large)),
});

export const targetSheet = (
  number: string,
  hard: boolean,
  large: boolean,
): Numbered<SolvedTarget> =>
  different(
    number,
    perSheet('target', large),
    (seed) => {
      const puzzle = makeTarget(seed, hard);
      return { ...puzzle, steps: solveTarget(puzzle) ?? [] };
    },
    (p) => `${[...p.numbers].sort((a, b) => a - b).join()}=${p.target}`,
  );

/** Both trails: numbers, then circles and squares. */
export const trailSheet = (number: string): Numbered<Trail> => ({
  number,
  items: [makeTrail('A', `paper:${number}`), makeTrail('B', `paper:${number}`)],
});

const after = (number: string) =>
  ((parseInt(number, 16) + 1) % 65536).toString(16).toUpperCase().padStart(4, '0');

/** One passage a sheet. A number that would bring a passage twice gives way to the next one. */
export function readingSheets(
  numbers: readonly string[],
  passages: readonly Passage[],
  length: PassageLength,
  difficulty?: Passage['level'],
): Numbered<Passage>[] {
  const out: Numbered<Passage>[] = [];
  const pool = passages.filter(
    (p) => p.length === length && (!difficulty || p.level === difficulty),
  );
  for (const first of numbers.slice(0, pool.length)) {
    for (let number = first; ; number = after(number)) {
      const p = pickPassage(pool, pool[0]!.lang, length, [], `paper:${number}`);
      if (!p) return out;
      if (out.some((s) => s.number === number || s.items[0] === p)) continue;
      out.push({ number, items: [p] });
      break;
    }
  }
  return out;
}

/** One page of a print: a sheet, one half of a sheet, or the answers to some sheets. */
export type Leaf<S> = { sheet: S; part?: number } | { answers: S[] };

/** How many sheets have room on one page of answers. */
export const ANSWERS_FOR = 5;

/** The pages in print order. `parts`: pages a sheet; `room`: sheets on one page of answers. */
export function leaves<S>(sheets: readonly S[], answers: boolean, parts = 1, room = ANSWERS_FOR) {
  const out: Leaf<S>[] = sheets.flatMap((sheet): Leaf<S>[] =>
    parts === 1 ? [{ sheet }] : Array.from({ length: parts }, (_, part) => ({ sheet, part })),
  );
  if (answers)
    for (let i = 0; i < sheets.length; i += room) out.push({ answers: sheets.slice(i, i + room) });
  return out;
}

/** The time table for Read Aloud: words per minute for every time, good for every passage. */
export const TIMES: Record<PassageLength, { words: number[]; seconds: number[] }> = {
  short: { words: run(50, 70, 5), seconds: run(15, 60, 5) },
  medium: { words: run(105, 135, 5), seconds: run(30, 120, 10) },
  long: { words: run(180, 215, 5), seconds: run(60, 195, 15) },
};
function run(from: number, to: number, step: number): number[] {
  return Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);
}
export const tableValue = (words: number, seconds: number): number =>
  Math.round(wordsPerMinute(words, seconds * 1000));

/** Type size in points that keeps a passage on its page, also on US Letter. */
export function readingType(text: string, large: boolean): number {
  const [most, width, room, line] = large ? [22, 176, 170, 1.45] : [16, 144, 178, 1.6];
  const paragraphs = text.split('\n\n');
  for (let pt = most; pt > 11; pt -= 0.5) {
    const em = pt * 0.3528;
    // A letter is a little under half an em wide; the last word of a line often moves down.
    const letters = width / (em * 0.485) - 4;
    const lines = paragraphs.reduce((sum, p) => sum + Math.ceil((p.length + 3) / letters), 0);
    if (lines * em * line <= room) return pt;
  }
  return 11;
}

/** Where "Start" and "End" stand: on the side of the shape with the most room. */
export type Side = 'below' | 'above' | 'right' | 'left';
export interface TrailMark {
  id: string;
  end: 'start' | 'end';
  x: number;
  y: number;
  side: Side;
}
/** `width`, `height` of the board and `d`, the size of a shape, in mm. */
export function trailMarks(trail: Trail, width: number, height: number, d: number): TrailMark[] {
  const [w, h] = d > 14 ? [15, 6] : [11, 4.5];
  const sides: [Side, number, number][] = [
    ['below', 0, d / 2 + h / 2 + 0.6],
    ['above', 0, -(d / 2 + h / 2 + 0.6)],
    ['right', d / 2 + w / 2 + 0.8, 0],
    ['left', -(d / 2 + w / 2 + 0.8), 0],
  ];
  const taken: { x: number; y: number }[] = [];
  return (['start', 'end'] as const).map((end) => {
    const id = trail.order.at(end === 'start' ? 0 : -1) as string;
    const node = trail.nodes.find((n) => n.id === id) as Trail['nodes'][number];
    const spots = sides.map(([side, dx, dy]) => {
      const x = (node.x / 100) * width + dx;
      const y = (node.y / 100) * height + dy;
      const gap = (px: number, py: number, half: number, halfH = half) =>
        Math.hypot(
          Math.max(Math.abs(px - x) - w / 2 - half, 0),
          Math.max(Math.abs(py - y) - h / 2 - halfH, 0),
        );
      const room = Math.min(
        // Enough room is enough: then the first side in the list wins.
        6,
        x - w / 2,
        width - x - w / 2,
        y - h / 2,
        height - y - h / 2,
        ...trail.nodes
          .filter((n) => n.id !== id)
          .map((n) => gap((n.x / 100) * width, (n.y / 100) * height, d / 2)),
        ...taken.map((t) => gap(t.x, t.y, w / 2, h / 2)),
      );
      return { side, x, y, room };
    });
    const best = spots.reduce((a, b) => (b.room > a.room ? b : a));
    taken.push(best);
    return { id, end, x: node.x, y: node.y, side: best.side };
  });
}
