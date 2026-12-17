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

/**
 * Stores events that already exist (from an import or another device). Events with an id that is
 * already stored are skipped, so the same events can be added any number of times.
 */
export async function putEvents(events: readonly LogEvent[]): Promise<number> {
  let added = 0;
  await transact('events', 'readwrite', async (tx) => {
    const store = tx.objectStore('events');
    for (const event of events) {
      if ((await done(store.getKey(event.id))) !== undefined) continue;
      await done(store.add(event));
      added += 1;
    }
  });
  return added;
}

/** Every event, oldest first. */
export function listEvents(): Promise<LogEvent[]> {
  return transact('events', 'readonly', (tx) => done(tx.objectStore('events').getAll()));
}
