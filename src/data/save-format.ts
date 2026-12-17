// The save file: one JSON text with every event. The same text is the downloaded backup and the
// cloud copy. Merging is a union by event id, so merging the same file twice changes nothing and
// two devices can always be combined without losing anything.

import type { EventType, LogEvent, Tombstone } from './events.ts';

export const SAVE_APP = 'mimynd';
export const SAVE_FORMAT = 1;

export interface SaveFile {
  app: typeof SAVE_APP;
  format: number;
  /** When the file was written, UTC ms. */
  saved: number;
  events: LogEvent[];
}

const TYPES: readonly EventType[] = [
  'session.completed',
  'result.recorded',
  'selfcheck.recorded',
  'puzzle.completed',
  'setting.changed',
  'profile.updated',
  'vacation.set',
  'event.deleted',
];

export function toSaveText(events: readonly LogEvent[], saved = Date.now()): string {
  const file: SaveFile = { app: SAVE_APP, format: SAVE_FORMAT, saved, events: [...events] };
  return JSON.stringify(file);
}

export function isEvent(e: unknown): e is LogEvent {
  if (!e || typeof e !== 'object') return false;
  const x = e as Record<string, unknown>;
  return (
    typeof x['id'] === 'string' &&
    /^[0-9A-HJKMNP-TV-Z]{26}$/.test(x['id']) &&
    typeof x['dev'] === 'string' &&
    typeof x['ts'] === 'number' &&
    Number.isFinite(x['ts']) &&
    typeof x['day'] === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(x['day']) &&
    typeof x['tz'] === 'number' &&
    TYPES.includes(x['t'] as EventType) &&
    typeof x['v'] === 'number' &&
    typeof x['p'] === 'object' &&
    x['p'] !== null
  );
}

export type ParseResult =
  { ok: true; file: SaveFile } | { ok: false; reason: 'json' | 'app' | 'format' | 'events' };

/** Reads a save file and checks every event; nothing partial is ever accepted. */
export function parseSave(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'json' };
  }
  const file = data as Partial<SaveFile> | null;
  if (!file || file.app !== SAVE_APP) return { ok: false, reason: 'app' };
  if (typeof file.format !== 'number' || file.format > SAVE_FORMAT)
    return { ok: false, reason: 'format' };
  if (!Array.isArray(file.events) || !file.events.every(isEvent))
    return { ok: false, reason: 'events' };
  return {
    ok: true,
    file: {
      app: SAVE_APP,
      format: file.format,
      saved: Number(file.saved) || 0,
      events: file.events,
    },
  };
}

/** Ids removed by tombstones (kept here too, so this module needs nothing from the database). */
export function removedIds(events: readonly LogEvent[]): Set<string> {
  const ids = new Set<string>();
  for (const e of events)
    if (e.t === 'event.deleted') for (const id of (e.p as Tombstone).ids ?? []) ids.add(id);
  return ids;
}

/** Union by id, oldest first, without anything a tombstone removed. */
export function mergeEvents(a: readonly LogEvent[], b: readonly LogEvent[]): LogEvent[] {
  const gone = removedIds([...a, ...b]);
  const byId = new Map<string, LogEvent>();
  for (const e of [...a, ...b]) if (!byId.has(e.id) && !gone.has(e.id)) byId.set(e.id, e);
  return [...byId.values()].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
}
