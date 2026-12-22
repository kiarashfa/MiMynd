// Daily puzzle results in the event log. One `puzzle.completed` event per finished puzzle; the
// puzzle itself is never stored, since its date rebuilds it.

import type { Solve } from '../engine/puzzle/streak.ts';
import { localDate } from '../engine/time.ts';
import type { PuzzleKind } from '../engine/puzzle/daily.ts';
import { appendEvent, listEvents } from './events.ts';

/** Puzzle date, kind, active ms, hints, mistakes, solved (false when the answer was shown). */
export interface PuzzlePayload {
  d: string;
  k: PuzzleKind;
  ms: number;
  h: number;
  m: number;
  ok: boolean;
}

export interface StoredPuzzle {
  id: string;
  ts: number;
  /** The day it was finished (the puzzle's own date is `p.d`). */
  day: string;
  p: PuzzlePayload;
}

export function recordPuzzle(payload: PuzzlePayload) {
  return appendEvent('puzzle.completed', payload);
}

export async function listPuzzles(): Promise<StoredPuzzle[]> {
  const events = await listEvents();
  return events
    .filter((e) => e.t === 'puzzle.completed')
    .map((e) => ({ id: e.id, ts: e.ts, day: e.day, p: e.p as PuzzlePayload }));
}

/** The first finish of each puzzle date, which is the one that counts. */
export function firstFinishes(list: readonly StoredPuzzle[]): Map<string, StoredPuzzle> {
  const out = new Map<string, StoredPuzzle>();
  for (const item of list) if (!out.has(item.p.d)) out.set(item.p.d, item);
  return out;
}

/** Stored finishes in the shape the run rules read. */
export const solves = (list: readonly StoredPuzzle[]): Solve[] =>
  list.map((x) => ({
    day: x.day,
    d: x.p.d,
    ok: x.p.ok,
    h: x.p.h,
    began: localDate(new Date(x.ts - x.p.ms)),
  }));
