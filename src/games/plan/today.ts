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
  const recent = sessions.flatMap((s) => s.p.g.filter((id) => gymIds.has(id)));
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
}

export function loadProgress(day: string): Progress | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Progress | null;
    return saved && saved.day === day ? saved : undefined;
  } catch {
    return undefined;
  }
}

export function saveProgress(progress: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Without storage the plan still runs; it just cannot resume.
  }
}

export function clearProgress() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
