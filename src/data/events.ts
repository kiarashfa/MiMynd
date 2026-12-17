// The append-only event log. Everything the app shows (profile, streak, badges, personal bests) is
// derived from these events, so the log is the only thing that has to be saved or merged.
// Keys are short on purpose: the whole log travels as one save file.

import { localDate, tzOffsetMin } from '../engine/time.ts';
import { done, transact } from './db.ts';
import { ulid } from './ulid.ts';

export type EventType =
  | 'session.completed'
  | 'result.recorded'
  | 'selfcheck.recorded'
  | 'puzzle.completed'
  | 'setting.changed'
  | 'profile.updated'
  | 'vacation.set'
  | 'event.deleted';

export interface LogEvent<P = unknown> {
  /** ULID: unique across devices and sorted by creation time. */
  id: string;
  /** The device that wrote the event. */
  dev: string;
  /** Creation time, UTC milliseconds. */
  ts: number;
  /** Local calendar date at creation, YYYY-MM-DD. */
  day: string;
  /** Minutes east of UTC at creation. */
  tz: number;
  /** Event type. */
  t: EventType;
  /** Payload version, so old payloads can still be read after the shape changes. */
  v: number;
  /** Payload. */
  p: P;
}

const DEVICE_KEY = 'deviceId';

let deviceId: Promise<string> | null = null;

/** This browser's device id, made on first use and kept in the database. */
export function getDeviceId(): Promise<string> {
  deviceId ??= transact('meta', 'readwrite', async (tx) => {
    const store = tx.objectStore('meta');
    const known = await done(store.get(DEVICE_KEY));
    if (typeof known === 'string') return known;
    const fresh = ulid();
    await done(store.put(fresh, DEVICE_KEY));
    return fresh;
  });
  return deviceId;
}

/** Builds an event without storing it. */
export function makeEvent<P>(
  dev: string,
  t: EventType,
  p: P,
  v = 1,
  now: Date = new Date(),
): LogEvent<P> {
  return {
    id: ulid(now.getTime()),
    dev,
    ts: now.getTime(),
    day: localDate(now),
    tz: tzOffsetMin(now),
    t,
    v,
    p,
  };
}

type Listener = (event: LogEvent) => void;
const listeners = new Set<Listener>();

/** Calls `fn` after each stored event. Returns a function that stops it. */
export function onAppend(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function appendEvent<P>(t: EventType, p: P, v = 1): Promise<LogEvent<P>> {
  const event = makeEvent(await getDeviceId(), t, p, v);
  await transact('events', 'readwrite', async (tx) => {
    await done(tx.objectStore('events').add(event));
  });
  for (const fn of listeners) fn(event);
  return event;
}

/** Payload of an `event.deleted` tombstone: the events it removes, on this device and on merge. */
export interface Tombstone {
  ids: string[];
}

/** Ids removed by the tombstones among `events`. */
export function tombstoned(events: readonly LogEvent[]): Set<string> {
  const ids = new Set<string>();
  for (const e of events)
    if (e.t === 'event.deleted') for (const id of (e.p as Tombstone).ids ?? []) ids.add(id);
  return ids;
}

/**
 * Removes events for good: the events go, and a tombstone stays so a merge with an older copy
 * never brings them back. Used for data that is replaced, such as an earlier profile photo.
 */
export async function removeEvents(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const stone = makeEvent<Tombstone>(await getDeviceId(), 'event.deleted', { ids: [...ids] });
  await transact('events', 'readwrite', async (tx) => {
    const store = tx.objectStore('events');
    await done(store.add(stone));
    for (const id of ids) await done(store.delete(id));
  });
  for (const fn of listeners) fn(stone);
}

/**
 * Stores events that already exist (from an import or another device). Events with an id that is
 * already stored are skipped, so the same events can be added any number of times. Tombstones on
 * either side win: removed events are neither added nor kept.
 */
export async function putEvents(events: readonly LogEvent[]): Promise<number> {
  let added = 0;
  await transact('events', 'readwrite', async (tx) => {
    const store = tx.objectStore('events');
    const existing = (await done(store.getAll())) as LogEvent[];
    const gone = tombstoned([...existing, ...events]);
    for (const event of events) {
      if (gone.has(event.id)) continue;
      if ((await done(store.getKey(event.id))) !== undefined) continue;
      await done(store.add(event));
      added += 1;
    }
    for (const e of existing) if (gone.has(e.id)) await done(store.delete(e.id));
  });
  return added;
}

/** Every event, oldest first. */
export function listEvents(): Promise<LogEvent[]> {
  return transact('events', 'readonly', (tx) => done(tx.objectStore('events').getAll()));
}
