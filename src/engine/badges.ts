// Badges, worked out again every time from facts in the event log, so they never get lost and
// never depend on where they were earned. Each badge knows the day it was earned; one that is not
// earned yet shows how far along it is.

import { runReached } from './puzzle/streak.ts';
import { addDays } from './sessions.ts';

/** Days in a row of solving the daily puzzle for the puzzle badge. */
export const PUZZLE_RUN = 7;

function longestRun(days: readonly string[]): number {
  let best = 0;
  for (let n = 1; n <= days.length; n++) if (runReached(days, n)) best = n;
  return best;
}

export interface BadgeFacts {
  /** Completed daily plans, oldest first. */
  sessions: { day: string }[];
  /** Medals won, oldest first. */
  medals: { day: string; medal: 'gold' | 'silver' | 'bronze' }[];
  /** Personal bests, oldest first; `leap` marks one after a long plateau. */
  bests: { day: string; leap: boolean }[];
  /** Self-checks, oldest first. */
  checks: { day: string }[];
  /** Weeks that reached the streak threshold, with the run length then. */
  streak: { day: string; run: number }[];
  /** Exercises played, oldest first (any number of times each). */
  played?: { id: string; day: string }[];
  /** Every exercise there is, for the badge that asks for all of them. */
  games?: readonly string[];
  /** Exercises added later, with the day from which the badge asks for them too. */
  gamesFrom?: Readonly<Record<string, string>>;
  /** Days whose daily puzzle was solved on that same day. */
  puzzleDays?: readonly string[];
}

export interface Badge {
  id: string;
  /** Day earned. */
  earned?: string;
  have: number;
  need: number;
}

/** Days away after which coming back earns the Comeback badge. */
export const COMEBACK_DAYS = 14;

const SESSIONS = [1, 10, 50, 100, 250, 365, 500, 1000];
const WEEKS = [4, 12, 26, 52];
const CHECKS = [5, 10, 25];

/** A count badge: earned on the day of the n-th fact. */
function count(id: string, facts: readonly { day: string }[], need: number): Badge {
  return { id, earned: facts[need - 1]?.day, have: Math.min(facts.length, need), need };
}

function daysBetween(a: string, b: string): number {
  let n = 0;
  for (let d = a; d < b && n <= COMEBACK_DAYS; d = addDays(d, 1)) n++;
  return n;
}

export function badges(f: BadgeFacts): Badge[] {
  const list: Badge[] = [];
  for (const n of SESSIONS) list.push(count(`sessions-${n}`, f.sessions, n));
  for (const medal of ['gold', 'silver', 'bronze'] as const) {
    list.push(
      count(
        `first-${medal}`,
        f.medals.filter((m) => m.medal === medal),
        1,
      ),
    );
  }
  const golds = f.medals.filter((m) => m.medal === 'gold');
  list.push(count('gold-10', golds, 10), count('gold-50', golds, 50));
  list.push(count('best-1', f.bests, 1), count('best-10', f.bests, 10));
  list.push(
    count(
      'leap',
      f.bests.filter((b) => b.leap),
      1,
    ),
  );
  for (const n of WEEKS) {
    const step = f.streak.find((s) => s.run >= n);
    list.push({
      id: `weeks-${n}`,
      earned: step?.day,
      have: Math.min(n, Math.max(0, ...f.streak.map((s) => s.run))),
      need: n,
    });
  }
  for (const n of CHECKS) list.push(count(`checks-${n}`, f.checks, n));
  const days = [...new Set(f.sessions.map((s) => s.day))].sort();
  let comeback: string | undefined;
  for (let i = 1; i < days.length && !comeback; i++) {
    if (daysBetween(days[i - 1] as string, days[i] as string) >= COMEBACK_DAYS) comeback = days[i];
  }
  list.push({ id: 'comeback', earned: comeback, have: comeback ? 1 : 0, need: 1 });
  if (f.puzzleDays) {
    list.push({
      id: 'puzzle-7',
      earned: runReached(f.puzzleDays, PUZZLE_RUN),
      have: Math.min(PUZZLE_RUN, longestRun(f.puzzleDays)),
      need: PUZZLE_RUN,
    });
  }
  if (f.games?.length) {
    // Earned on the day the last exercise was played for the first time.
    const first = new Map<string, string>();
    for (const p of f.played ?? []) if (!first.has(p.id)) first.set(p.id, p.day);
    const have = f.games.filter((g) => first.has(g));
    // On each day a new exercise was tried: were all of those asked for on that day done by then?
    // So a badge earned before another exercise was added stays earned.
    const earned = have
      .map((g) => first.get(g) as string)
      .sort()
      .find((day) =>
        (f.games ?? []).every(
          (g) => (f.gamesFrom?.[g] ?? '') > day || (first.get(g) ?? '9999') <= day,
        ),
      );
    list.push({
      id: 'all-games',
      earned,
      have: earned ? f.games.length : have.length,
      need: f.games.length,
    });
  }
  return list;
}
