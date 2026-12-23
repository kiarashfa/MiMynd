import { test } from 'node:test';
import { expect } from '@playwright/test';
import { addDays } from '../../src/engine/sessions.ts';
import { streak, streakTimeline } from '../../src/engine/streak.ts';

// Weeks start on Monday here; 2027-03-01 is a Monday.
const week = (start: string, offsets: number[]) => offsets.map((o) => addDays(start, o));

test('counts weeks with three practice days, keeps the current week alive', () => {
  const days = new Set([
    ...week('2027-03-01', [0, 2, 4]),
    ...week('2027-03-08', [1, 3, 5]),
    ...week('2027-03-15', [0]),
  ]);
  const s = streak(days, '2027-03-16', 1);
  expect(s).toMatchObject({ current: 2, best: 2, thisWeek: 1, needed: 2, qualified: false });
  days.add('2027-03-17');
  days.add('2027-03-18');
  expect(streak(days, '2027-03-18', 1)).toMatchObject({ current: 3, qualified: true, needed: 0 });
});

test('a missed week resets the count but not the best; single missed days never matter', () => {
  const days = new Set([
    ...week('2027-03-01', [0, 1, 2]),
    ...week('2027-03-08', [0, 3, 6]),
    ...week('2027-03-15', [0]),
    ...week('2027-03-22', [0, 1, 2]),
  ]);
  expect(streak(days, '2027-03-29', 1)).toMatchObject({ current: 1, best: 2 });
});

test('vacation weeks neither count nor break the streak', () => {
  const days = new Set([...week('2027-03-01', [0, 1, 2]), ...week('2027-03-15', [0, 1, 2])]);
  expect(streak(days, '2027-03-19', 1).current).toBe(1);
  expect(streak(days, '2027-03-19', 1, 3, [{ from: '2027-03-09', to: '2027-03-12' }]).current).toBe(
    2,
  );
  expect(streak(days, '2027-03-19', 1, 3, [{ from: '2027-03-18' }]).onVacation).toBe(true);
});

test('the timeline gives the day each week qualified', () => {
  const days = new Set([...week('2027-03-01', [0, 2, 4, 5]), ...week('2027-03-08', [1, 3, 5])]);
  expect(streakTimeline(days, '2027-03-20', 1).steps).toEqual([
    { day: '2027-03-05', run: 1 },
    { day: '2027-03-13', run: 2 },
  ]);
});
