import { test } from 'node:test';
import { expect } from '@playwright/test';
import { badges, type BadgeFacts } from '../../src/engine/badges.ts';
import { bestEvents, plateau, points } from '../../src/games/progress/feeds.ts';
import type { StoredResult } from '../../src/data/results.ts';

const empty: BadgeFacts = { sessions: [], medals: [], bests: [], checks: [], streak: [] };
const byId = (list: ReturnType<typeof badges>, id: string) => list.find((b) => b.id === id);

test('count badges carry the day they were earned and show progress before that', () => {
  const sessions = Array.from({ length: 12 }, (_, i) => ({
    day: `2027-03-${String(i + 1).padStart(2, '0')}`,
  }));
  const list = badges({ ...empty, sessions });
  expect(byId(list, 'sessions-1')?.earned).toBe('2027-03-01');
  expect(byId(list, 'sessions-10')?.earned).toBe('2027-03-10');
  expect(byId(list, 'sessions-50')).toMatchObject({ earned: undefined, have: 12, need: 50 });
});

test('medals, bests, leaps, steady weeks, checks and a comeback', () => {
  const list = badges({
    sessions: [{ day: '2027-01-01' }, { day: '2027-01-20' }],
    medals: [
      { day: '2027-01-01', medal: 'bronze' },
      { day: '2027-01-02', medal: 'gold' },
    ],
    bests: [
      { day: '2027-01-03', leap: false },
      { day: '2027-01-09', leap: true },
    ],
    checks: Array.from({ length: 5 }, (_, i) => ({ day: `2027-02-0${i + 1}` })),
    streak: [1, 2, 3, 4].map((run) => ({ day: `2027-03-0${run}`, run })),
  });
  expect(byId(list, 'first-gold')?.earned).toBe('2027-01-02');
  expect(byId(list, 'first-silver')?.earned).toBeUndefined();
  expect(byId(list, 'best-1')?.earned).toBe('2027-01-03');
  expect(byId(list, 'leap')?.earned).toBe('2027-01-09');
  expect(byId(list, 'weeks-4')?.earned).toBe('2027-03-04');
  expect(byId(list, 'checks-5')?.earned).toBe('2027-02-05');
  expect(byId(list, 'comeback')?.earned).toBe('2027-01-20');
});

const sm = (ms: number, day: string, ok = true): StoredResult => ({
  id: day + ms,
  ts: Date.parse(day),
  day,
  r: {
    g: 'speed-math',
    c: { f: 'sheet', n: 20, l: 1, s: 'x' },
    m: { ms, ft: 1, w: 0, pz: 0 },
    im: 'touch',
    pace: 'standard',
    ok,
  },
});

test('personal bests, leaps after a plateau, and points for the profile', () => {
  const runs = [
    sm(60_000, '2027-01-01'),
    sm(55_000, '2027-01-02'),
    ...Array.from({ length: 8 }, (_, i) => sm(58_000, `2027-01-1${i}`)),
    sm(50_000, '2027-01-20'),
  ];
  const events = bestEvents(runs);
  expect(events.map((e) => [e.day, e.leap])).toEqual([
    ['2027-01-02', false],
    ['2027-01-20', true],
  ]);
  expect(plateau(runs.slice(0, -1))).toBe(8);
  expect(plateau(runs)).toBeUndefined();
  expect(bestEvents([sm(10, '2027-01-01'), sm(5, '2027-01-02', false)])).toEqual([]);
  const pts = points(runs, [
    { id: 'c', ts: 1, day: '2027-01-01', p: { c: 50_000, sm: 20_000, sx: 30_000, r: 14 } },
  ]);
  expect(pts.filter((p) => p.axis === 'calculation')).toHaveLength(runs.length);
  expect(pts.find((p) => p.axis === 'attention')?.value).toBeCloseTo(1.5);
  expect(pts.filter((p) => p.axis === 'speed')).toHaveLength(2);
});

test('the every-exercise badge counts each exercise once and is earned on the last new one', () => {
  const games = ['speed-math', 'read-aloud', 'n-back'];
  const base = { sessions: [], medals: [], bests: [], checks: [], streak: [], games };
  const find = (played: { id: string; day: string }[]) =>
    badges({ ...base, played }).find((b) => b.id === 'all-games');
  expect(find([])).toMatchObject({ have: 0, need: 3, earned: undefined });
  expect(
    find([
      { id: 'speed-math', day: '2027-01-01' },
      { id: 'speed-math', day: '2027-01-02' },
      { id: 'read-aloud', day: '2027-01-03' },
    ]),
  ).toMatchObject({ have: 2, earned: undefined });
  expect(
    find([
      { id: 'speed-math', day: '2027-01-01' },
      { id: 'read-aloud', day: '2027-01-03' },
      { id: 'n-back', day: '2027-01-05' },
      { id: 'n-back', day: '2027-01-09' },
    ]),
  ).toMatchObject({ have: 3, earned: '2027-01-05' });
  // An exercise added later: a badge earned before that day stays, and after it all are needed.
  const later = { games: [...games, 'rule-switch'], gamesFrom: { 'rule-switch': '2027-02-01' } };
  const three = (last: string) => [
    { id: 'speed-math', day: '2027-01-01' },
    { id: 'read-aloud', day: '2027-01-03' },
    { id: 'n-back', day: last },
  ];
  const withLater = (played: { id: string; day: string }[]) =>
    badges({ ...base, ...later, played }).find((b) => b.id === 'all-games');
  expect(withLater(three('2027-01-05'))).toMatchObject({ have: 4, need: 4, earned: '2027-01-05' });
  expect(withLater(three('2027-02-05'))).toMatchObject({ have: 3, need: 4, earned: undefined });
  expect(
    withLater([...three('2027-02-05'), { id: 'rule-switch', day: '2027-02-08' }]),
  ).toMatchObject({ have: 4, earned: '2027-02-08' });
  expect(badges(base).some((b) => b.id === 'all-games')).toBe(true);
  expect(badges({ ...base, games: undefined }).some((b) => b.id === 'all-games')).toBe(false);
});
