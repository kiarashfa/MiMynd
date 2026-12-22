// Today's plan: which exercises, and how far along the visitor is. Progress is kept per local day
// in localStorage, so leaving the page and coming back continues where it stopped.

import { gymGames } from '../../config/games.ts';
import type { SessionMode, SessionPayload, Stored } from '../../data/sessions.ts';
import {
  dailyPlan,
  pickGymGame,
  quickPlan,
  type Domain,
  type PlanSlot,
} from '../../engine/plan.ts';

const KEY = 'mimynd:plan';
const LOAD_WINDOW = 7;

export function buildPlan(
  mode: SessionMode,
  sessions: readonly Stored<SessionPayload>[],
  day: string,
): PlanSlot[] {
  const gymIds = new Set(gymGames.map((g) => g.id));
  // Only earlier days: the day's plan must not change once it has been played.
  const recent = sessions
    .filter((s) => s.day < day)
    .flatMap((s) => s.p.g.filter((id) => gymIds.has(id)));
  const load: Partial<Record<Domain, number>> = {};
  for (const id of recent.slice(-LOAD_WINDOW)) {
    const domain = gymGames.find((g) => g.id === id)?.domain;
    if (domain) load[domain] = (load[domain] ?? 0) + 1;
  }
  const input = { games: gymGames, recent, load, seed: day };
  return mode === 'quick' ? quickPlan(pickGymGame(input)) : dailyPlan(input);
}

export interface Progress {
  day: string;
  mode: SessionMode;
  step: number;
  /** Steps passed over, which do not count as done. */
  skipped?: number[];
}

// One entry per mode: a quick round never overwrites how far the standard plan got.
const keyOf = (mode: SessionMode) => `${KEY}:${mode}`;

export function loadProgress(day: string, mode: SessionMode): Progress | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(keyOf(mode)) ?? 'null') as Progress | null;
    return saved && saved.day === day ? saved : undefined;
  } catch {
    return undefined;
  }
}

export function saveProgress(progress: Progress) {
  try {
    localStorage.setItem(keyOf(progress.mode), JSON.stringify(progress));
  } catch {
    // Without storage the plan still runs; it just cannot resume.
  }
}

export function clearProgress(mode: SessionMode) {
  try {
    localStorage.removeItem(keyOf(mode));
  } catch {
    // Nothing to clear.
  }
}
