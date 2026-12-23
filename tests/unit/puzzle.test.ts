import { test } from 'node:test';
import { expect } from '@playwright/test';
import { puzzleFor, recentDays, versionFor, weekday } from '../../src/engine/puzzle/daily.ts';
import { adjacent, GRID, LENGTH, makePath, turns } from '../../src/engine/puzzle/path.ts';
import { makePattern, PER_PUZZLE, unambiguous } from '../../src/engine/puzzle/pattern.ts';
import {
  conflicts,
  countSolutions,
  makeSudoku,
  MIN_CLUES,
} from '../../src/engine/puzzle/sudoku.ts';
import { apply, combine, makeTarget, solveTarget } from '../../src/engine/puzzle/target.ts';

const YEAR = recentDays('2027-12-31', 365);

test('the week maps days to puzzles, the same for the same date', () => {
  expect(weekday('2027-03-15')).toBe(1);
  const week = recentDays('2027-03-21', 7)
    .reverse()
    .map((d) => puzzleFor(d));
  expect(week.map((p) => `${p.kind}${p.hard ? '+' : ''}`)).toEqual([
    'target',
    'sudoku4',
    'pattern',
    'path',
    'target+',
    'sudoku6',
    'pattern+',
  ]);
  expect(puzzleFor('2027-03-14')).toEqual(puzzleFor('2027-03-14'));
  expect(versionFor('2027-03-14')).toBe(1);
  expect(recentDays('2027-03-01', 3)).toEqual(['2027-03-01', '2027-02-28', '2027-02-27']);
});

test('Make the Target: a year of puzzles, all solvable in two steps or more', () => {
  for (const day of YEAR) {
    const p = puzzleFor(day);
    if (p.kind !== 'target') continue;
    const t = makeTarget(p.seed, p.hard);
    expect(t.numbers).toHaveLength(p.hard ? 5 : 4);
    const steps = solveTarget(t);
    expect(steps?.length ?? 0).toBeGreaterThanOrEqual(2);
    // The steps really reach the target.
    expect(steps?.at(-1)?.result).toBe(t.target);
    for (const s of steps ?? []) expect(apply(s.a, s.op, s.b)).toBe(s.result);
  }
  expect(combine([3, 4, 5], 0, 'x', 2)).toEqual([15, 4]);
  expect(combine([3, 4], 0, '-', 1)).toBeUndefined();
});

test('Mini Sudoku: a year of puzzles, each with exactly one solution', () => {
  for (const day of YEAR) {
    const p = puzzleFor(day);
    if (p.kind !== 'sudoku4' && p.kind !== 'sudoku6') continue;
    const size = p.kind === 'sudoku4' ? 4 : 6;
    const s = makeSudoku(p.seed, size);
    expect(countSolutions(size, [...s.puzzle])).toBe(1);
    expect(conflicts(size, s.solution).size).toBe(0);
    expect(s.puzzle.every((v, i) => v === 0 || v === s.solution[i])).toBe(true);
    expect(s.puzzle.filter((v) => v).length).toBeGreaterThanOrEqual(MIN_CLUES[size]);
  }
});

test('Number Pattern: a year of puzzles, every sequence with one right answer', () => {
  for (const day of YEAR) {
    const p = puzzleFor(day);
    if (p.kind !== 'pattern') continue;
    const seqs = makePattern(p.seed, p.hard);
    expect(seqs).toHaveLength(PER_PUZZLE);
    for (const s of seqs) {
      expect(s.shown).toHaveLength(5);
      expect(unambiguous(s.shown, s.next)).toBe(true);
      expect([...s.shown, s.next].every((v) => Number.isInteger(v) && v > 0)).toBe(true);
    }
  }
  expect(unambiguous([2, 4, 6, 8, 10], 12)).toBe(true);
  expect(unambiguous([2, 4, 6, 8, 10], 14)).toBe(false);
  expect(unambiguous([1, 2, 4, 8, 16], 32)).toBe(true);
});

test('Path Memory: a year of routes that never cross and turn at least three times', () => {
  for (const day of YEAR) {
    const p = puzzleFor(day);
    if (p.kind !== 'path') continue;
    const { cells } = makePath(p.seed);
    expect(cells).toHaveLength(LENGTH);
    expect(new Set(cells).size).toBe(LENGTH);
    expect(cells.every((c) => c >= 0 && c < GRID * GRID)).toBe(true);
    for (let i = 1; i < cells.length; i++)
      expect(adjacent(cells[i - 1] as number, cells[i] as number)).toBe(true);
    expect(turns(cells)).toBeGreaterThanOrEqual(3);
  }
});

// Played days must never change. If one of these fails, a generator changed its output: keep the
// old one for past dates and ship the change as a new version (see VERSIONS in daily.ts).
test('frozen days still give the same puzzles', () => {
  expect(JSON.stringify(FROZEN())).toBe(JSON.stringify(SNAPSHOT));
});

function FROZEN() {
  const t = puzzleFor('2027-03-15');
  const s = puzzleFor('2027-03-16');
  const pa = puzzleFor('2027-03-17');
  const pt = puzzleFor('2027-03-18');
  const s6 = puzzleFor('2027-03-20');
  return {
    target: makeTarget(t.seed, t.hard),
    sudoku4: makeSudoku(s.seed, 4).puzzle,
    pattern: makePattern(pa.seed, pa.hard).map((x) => x.shown),
    path: makePath(pt.seed).cells,
    sudoku6: makeSudoku(s6.seed, 6).puzzle,
  };
}

const SNAPSHOT = {
  target: { numbers: [8, 10, 2, 4], target: 30 },
  sudoku4: [0, 1, 0, 4, 3, 4, 0, 0, 4, 0, 0, 1, 0, 0, 0, 0],
  pattern: [
    [15, 20, 25, 30, 35],
    [1, 7, 14, 20, 27],
    [1, 2, 4, 8, 16],
  ],
  path: [18, 17, 22, 21, 20, 15, 16, 11],
  sudoku6: [
    0, 0, 5, 0, 0, 3, 0, 0, 0, 0, 4, 0, 0, 2, 0, 0, 0, 4, 0, 0, 3, 0, 0, 0, 0, 6, 4, 2, 0, 5, 5, 3,
    0, 4, 6, 0,
  ],
};

test('the puzzle run counts days solved on the day, and the badge needs seven', async () => {
  const { puzzleRun, runReached, solvedOnTheDay } =
    await import('../../src/engine/puzzle/streak.ts');
  const { badges } = await import('../../src/engine/badges.ts');
  const days = solvedOnTheDay([
    { day: '2027-03-10', d: '2027-03-10', ok: true },
    { day: '2027-03-12', d: '2027-03-11', ok: true },
    { day: '2027-03-12', d: '2027-03-12', ok: true },
    { day: '2027-03-13', d: '2027-03-13', ok: false },
    { day: '2027-03-14', d: '2027-03-14', ok: true },
  ]);
  expect(days).toEqual(['2027-03-10', '2027-03-12', '2027-03-14']);
  expect(puzzleRun(['2027-03-13', '2027-03-14'], '2027-03-15')).toBe(2);
  expect(puzzleRun(['2027-03-13', '2027-03-14'], '2027-03-16')).toBe(0);
  const week = recentDays('2027-03-20', 7).reverse();
  expect(runReached(week, 7)).toBe('2027-03-20');
  const base = { sessions: [], medals: [], bests: [], checks: [], streak: [] };
  expect(badges({ ...base, puzzleDays: week }).find((b) => b.id === 'puzzle-7')).toMatchObject({
    earned: '2027-03-20',
    have: 7,
  });
  expect(
    badges({ ...base, puzzleDays: week.slice(0, 4) }).find((b) => b.id === 'puzzle-7'),
  ).toMatchObject({ earned: undefined, have: 4 });
});
