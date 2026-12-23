import { test } from 'node:test';
import { expect } from '@playwright/test';
import { addDays, checkDue, sessionsSinceCheck, weekOf } from '../../src/engine/sessions.ts';
import { planMinutes, quickPlan } from '../../src/engine/plan.ts';

test('dates and weeks', () => {
  expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(weekOf('2027-03-14', 1)).toEqual([
    '2027-03-08',
    '2027-03-09',
    '2027-03-10',
    '2027-03-11',
    '2027-03-12',
    '2027-03-13',
    '2027-03-14',
  ]);
  expect(weekOf('2027-03-14', 0)[0]).toBe('2027-03-14');
  expect(weekOf('2027-03-14', 6)[0]).toBe('2027-03-13');
});

test('a self-check is due every five sessions after the last one', () => {
  expect(checkDue([1, 2, 3, 4], [])).toBe(false);
  expect(checkDue([1, 2, 3, 4, 5], [])).toBe(true);
  expect(sessionsSinceCheck([1, 2, 3, 4, 5, 6, 7], [5])).toBe(2);
  expect(checkDue([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [5])).toBe(true);
});

test('quick mode: short worksheet and a game, or a short reading without games', () => {
  expect(quickPlan(undefined).map((s) => s.gameId)).toEqual(['speed-math', 'read-aloud']);
  expect(
    quickPlan({ gameId: 'n-back', domain: 'memory', reason: 'rotation' }).map((s) => s.gameId),
  ).toEqual(['speed-math', 'n-back']);
  expect(planMinutes(quickPlan(undefined), 'quick')).toBe(2);
});
