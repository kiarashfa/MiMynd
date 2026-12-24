// Game results in the event log. Each finished run is one `result.recorded` event; personal bests,
// medals and the next level are always worked out again from these events.

import type { Format, InputMethod, Pace } from '../engine/math/scoring.ts';
import type { PassageLength } from '../engine/reading.ts';
import { appendEvent, listEvents, type LogEvent } from './events.ts';
import type { InLanguage } from './language.ts';

/* `c.cu` marks a practice round set up by hand: it is stored with `ok: false`, so it never counts
   toward bests, medals, levels or the Brain Profile. `c.lg` is the language of an exercise made of
   words (see language.ts). */

/** Payload of a Speed Math result. Keys are short because the whole log is one save file. */
export interface SpeedMathResult {
  g: 'speed-math';
  /** Sheet: format, problem count, level, seed. */
  c: { f: Format; n: number; l: number; s: string; cu?: 1 };
  /** Metrics: active ms, right first time (0 to 1, 3 decimals), wrong tries, pauses, medal won. */
  m: { ms: number; ft: number; w: number; pz: number; md?: 'g' | 's' | 'b' };
  im: InputMethod;
  pace: Pace;
  ok: boolean;
}

/** Payload of a Read Aloud result: passage id (or 'own' for pasted text), words, length; ms and words per minute. */
export interface ReadAloudResult {
  g: 'read-aloud';
  c: { p: string; w: number; len: PassageLength | 'own'; cu?: 1 } & InLanguage;
  m: { ms: number; wpm: number };
  ok: boolean;
}

/** Payload of an N-Back round: level, scored trials, seed; hits, misses, false alarms, accuracy, d prime. */
export interface NBackResult {
  g: 'n-back';
  c: { n: number; t: number; s: string; cu?: 1 };
  m: { h: number; mi: number; fa: number; acc: number; d: number };
  im: InputMethod;
  pace: Pace;
  ok: boolean;
}

/** Payload of a Spatial Span run: seed and directions played; longest forward and backward spans. */
export interface SpatialSpanResult {
  g: 'spatial-span';
  c: { s: string; d: 'f' | 'b' | 'fb'; cu?: 1 };
  m: { f?: number; b?: number };
  im: InputMethod;
  pace: Pace;
  ok: boolean;
}

/** Payload of a Word-List Recall run: list size and seed; words found and entries that matched none. */
export interface WordListResult {
  g: 'word-list';
  c: { n: number; s: string; cu?: 1 } & InLanguage;
  m: { f: number; x: number };
  pace: Pace;
  ok: boolean;
}

/**
 * Payload of a Name and Face round: faces, seed and mode, and for famous faces the tier and the
 * TMDB person ids shown (so the next rounds can avoid them); names right, how many of those were
 * typed, and for famous faces how many people were not known.
 */
export interface NameFaceResult {
  g: 'name-face';
  c: {
    n: number;
    s: string;
    m: 'learn' | 'recall';
    tr?: 1 | 2 | 3;
    p?: number[];
    cu?: 1;
  } & InLanguage;
  m: { f: number; ty: number; u?: number };
  pace: Pace;
  ok: boolean;
}

/** Payload of a Picture Recall round: theme, level, seed, offline pictures; hits, false picks, pictures studied. */
export interface PictureRecallResult {
  g: 'picture-recall';
  c: { t: 'food' | 'drinks' | 'cars'; l: number; s: string; o?: 1; cu?: 1 };
  m: { h: number; fa: number; k: number };
  pace: Pace;
  ok: boolean;
}

/** Payload of a Go / No-Go round: trials and seed; hits, misses, false alarms, median reaction ms, accuracy. */
export interface GoNoGoResult {
  g: 'go-no-go';
  c: { n: number; s: string; cu?: 1 };
  m: { h: number; mi: number; fa: number; rt: number; acc: number };
  im: InputMethod;
  pace: Pace;
  ok: boolean;
}

/** Payload of a Trail Making run: seed and parts played; ms and wrong taps for part A and part B. */
export interface TrailResult {
  g: 'trail-making';
  c: { s: string; p: 'AB' | 'A' | 'B'; cu?: 1 };
  m: { a?: number; b?: number; ea: number; eb: number };
  im: InputMethod;
  pace: Pace;
  ok: boolean;
}

/** Payload of a Visual Search round: level, boards and seed; median ms to find, share found on the first tap, wrong taps. */
export interface SearchResult {
  g: 'visual-search';
  c: { l: number; n: number; s: string; cu?: 1 };
  m: { ms: number; ft: number; w: number };
  im: InputMethod;
  pace: Pace;
  ok: boolean;
}

/**
 * Payload of a Rule Switch round: numbers, colors or both, level, questions and seed; median ms of
 * right answers just after a rule change and with the rule unchanged, share right.
 */
export interface RuleSwitchResult {
  g: 'rule-switch';
  c: { w: 'num' | 'color' | 'both'; l: number; n: number; s: string; cu?: 1 };
  m: { ms: number; sm?: number; acc: number };
  im: InputMethod;
  pace: Pace;
  ok: boolean;
}

export type GameResult =
  | SpeedMathResult
  | ReadAloudResult
  | NBackResult
  | SpatialSpanResult
  | WordListResult
  | NameFaceResult
  | PictureRecallResult
  | GoNoGoResult
  | TrailResult
  | SearchResult
  | RuleSwitchResult;

export interface StoredResult<R extends GameResult = GameResult> {
  id: string;
  ts: number;
  day: string;
  r: R;
}

export const RESULT_VERSION = 1;

export function recordResult(result: GameResult): Promise<LogEvent<GameResult>> {
  return appendEvent('result.recorded', result, RESULT_VERSION);
}

/** Every result of every game, oldest first. */
export async function listAllResults(): Promise<StoredResult[]> {
  const events = await listEvents();
  return events
    .filter((e) => e.t === 'result.recorded')
    .map((e) => ({ id: e.id, ts: e.ts, day: e.day, r: e.p as GameResult }));
}

/** Every result of one game, oldest first. */
export async function listResults<G extends GameResult['g']>(
  game: G,
): Promise<StoredResult<Extract<GameResult, { g: G }>>[]> {
  const events = await listEvents();
  return events
    .filter(
      (e): e is LogEvent<GameResult> =>
        e.t === 'result.recorded' && (e.p as GameResult | undefined)?.g === game,
    )
    .map((e) => ({ id: e.id, ts: e.ts, day: e.day, r: e.p as Extract<GameResult, { g: G }> }));
}
