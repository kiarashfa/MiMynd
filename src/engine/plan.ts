// The daily plan: Speed Math first, one Brain Gym game second, Read Aloud third. The second slot
// rotates: it favors the domain practiced least lately (then the one with the lowest profile
// trend), never repeats a game within three sessions, and always says why it was chosen.

import { createRng } from './rng.ts';

export type Domain = 'memory' | 'attention';

export interface GymGame {
  id: string;
  domain: Domain;
}

export interface PlanInput {
  games: readonly GymGame[];
  /** Second-slot games of past sessions, oldest first. */
  recent: readonly string[];
  /** Plays per domain over a recent window. */
  load: Partial<Record<Domain, number>>;
  /** Brain Profile index per domain (100 = your start), when known. */
  trend?: Partial<Record<Domain, number>>;
  /** Breaks ties the same way all day (for example the local date). */
  seed: string;
}

export type PlanReason = 'least-practiced' | 'lowest-trend' | 'rotation';

export interface GymPick {
  gameId: string;
  domain: Domain;
  reason: PlanReason;
}

export interface PlanSlot {
  slot: 1 | 2 | 3;
  gameId: string;
  domain?: Domain;
  reason?: PlanReason;
}

/** Games picked in this many latest sessions are skipped, so a game repeats at most every third session. */
export const NO_REPEAT_SESSIONS = 2;

export function pickGymGame(input: PlanInput): GymPick | undefined {
  if (input.games.length === 0) return undefined;
  const rng = createRng(`plan:v1:${input.seed}`);
  const blocked = new Set(input.recent.slice(-NO_REPEAT_SESSIONS));
  const open = input.games.filter((g) => !blocked.has(g.id));
  const pool = open.length ? open : [...input.games];

  const domains = [...new Set(pool.map((g) => g.domain))];
  const load = (d: Domain) => input.load[d] ?? 0;
  const trend = (d: Domain) => input.trend?.[d] ?? Infinity;
  const minLoad = Math.min(...domains.map(load));
  let candidates = domains.filter((d) => load(d) === minLoad);
  let reason: PlanReason = candidates.length < domains.length ? 'least-practiced' : 'rotation';
  if (candidates.length > 1) {
    const minTrend = Math.min(...candidates.map(trend));
    const lowest = candidates.filter((d) => trend(d) === minTrend);
    if (Number.isFinite(minTrend) && lowest.length < candidates.length) reason = 'lowest-trend';
    candidates = lowest;
  }
  const domain = rng.pick(candidates);

  // Within the domain: the game played longest ago (or never), ties broken by the seed.
  const lastSeen = (id: string) => input.recent.lastIndexOf(id);
  const inDomain = pool.filter((g) => g.domain === domain);
  const oldest = Math.min(...inDomain.map((g) => lastSeen(g.id)));
  const game = rng.pick(inDomain.filter((g) => lastSeen(g.id) === oldest));
  return { gameId: game.id, domain, reason };
}

export function dailyPlan(input: PlanInput): PlanSlot[] {
  const pick = pickGymGame(input);
  const slots: PlanSlot[] = [{ slot: 1, gameId: 'speed-math' }];
  if (pick) slots.push({ slot: 2, gameId: pick.gameId, domain: pick.domain, reason: pick.reason });
  slots.push({ slot: 3, gameId: 'read-aloud' });
  return slots;
}

/** Quick mode: a short worksheet and one short game, or a short reading when there is no game. */
export function quickPlan(pick: GymPick | undefined): PlanSlot[] {
  const slots: PlanSlot[] = [{ slot: 1, gameId: 'speed-math' }];
  if (pick) slots.push({ slot: 2, gameId: pick.gameId, domain: pick.domain, reason: pick.reason });
  else slots.push({ slot: 3, gameId: 'read-aloud' });
  return slots;
}

/** Rough minutes per exercise, for "about N minutes" on Home. */
export const MINUTES: Record<string, { standard: number; quick: number }> = {
  'speed-math': { standard: 2, quick: 1 },
  'read-aloud': { standard: 2, quick: 1 },
};
export const GYM_MINUTES = { standard: 3, quick: 1 };

export function planMinutes(slots: readonly PlanSlot[], mode: 'standard' | 'quick'): number {
  return slots.reduce((sum, s) => sum + (MINUTES[s.gameId]?.[mode] ?? GYM_MINUTES[mode]), 0);
}
