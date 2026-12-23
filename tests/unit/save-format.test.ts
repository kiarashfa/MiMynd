import { test } from 'node:test';
import { expect } from '@playwright/test';
import { makeEvent } from '../../src/data/events.ts';
import { mergeEvents, parseSave, toSaveText } from '../../src/data/save-format.ts';
import { isValid } from '../../src/data/settings.ts';

const a = makeEvent(
  'dev-a',
  'session.completed',
  { m: 'standard', g: ['speed-math'] },
  1,
  new Date(2027, 2, 1, 9),
);
const b = makeEvent(
  'dev-b',
  'setting.changed',
  { k: 'pace', v: 'relaxed' },
  1,
  new Date(2027, 2, 2, 9),
);

test('a save file round-trips', () => {
  const parsed = parseSave(toSaveText([a, b], 123));
  expect(parsed).toEqual({
    ok: true,
    file: { app: 'mimynd', format: 1, saved: 123, events: [a, b] },
  });
});

test('anything unexpected is refused as a whole', () => {
  expect(parseSave('not json')).toEqual({ ok: false, reason: 'json' });
  expect(parseSave('{"app":"other","format":1,"events":[]}')).toEqual({ ok: false, reason: 'app' });
  expect(parseSave('{"app":"mimynd","format":99,"events":[]}')).toEqual({
    ok: false,
    reason: 'format',
  });
  const broken = JSON.parse(toSaveText([a, b]));
  broken.events[1].day = 'yesterday';
  expect(parseSave(JSON.stringify(broken))).toEqual({ ok: false, reason: 'events' });
  const unknownType = JSON.parse(toSaveText([a]));
  unknownType.events[0].t = 'something.else';
  expect(parseSave(JSON.stringify(unknownType)).ok).toBe(false);
});

test('merging is a union by id, in time order, and merging twice changes nothing', () => {
  const once = mergeEvents([b], [a, b]);
  expect(once).toEqual([a, b]);
  expect(mergeEvents(once, [a, b])).toEqual(once);
});

test('settings only accept known values', () => {
  expect(isValid('pace', 'relaxed')).toBe(true);
  expect(isValid('pace', 'fast')).toBe(false);
  expect(isValid('textSize', 3)).toBe(true);
  expect(isValid('textSize', 9)).toBe(false);
  expect(isValid('weekStart', '1')).toBe(true);
});

test('a tombstone removes its events from a merge, whichever side it comes from', () => {
  const stone = makeEvent('dev-a', 'event.deleted', { ids: [a.id] }, 1, new Date(2027, 2, 3, 9));
  expect(mergeEvents([a, b], [stone])).toEqual([b, stone]);
  expect(mergeEvents([stone], [a, b])).toEqual([b, stone]);
});
