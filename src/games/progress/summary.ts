// The figures Progress and the /user page share: practice days, the streak, badges and medals.

import type { StoredResult } from '../../data/results.ts';
import type {
  SelfCheckPayload,
  SessionPayload,
  Stored,
  VacationPayload,
} from '../../data/sessions.ts';
import { badges } from '../../engine/badges.ts';
import type { Weekday } from '../../engine/sessions.ts';
import { DEFAULT_THRESHOLD, streakTimeline } from '../../engine/streak.ts';
import { badgeFrom, games } from '../../config/games.ts';
import { bestEvents, medalFacts, medalTally, playedFacts } from './feeds.ts';

export interface Activity {
  results: StoredResult[];
  sessions: Stored<SessionPayload>[];
  checks: Stored<SelfCheckPayload>[];
  vacations: VacationPayload[];
  /** Days whose daily puzzle was solved that same day. */
  puzzleDays?: string[];
}

export function summarize(a: Activity, today: string, weekStart: Weekday) {
  const days = new Set(a.sessions.map((s) => s.day));
  const timeline = streakTimeline(days, today, weekStart, DEFAULT_THRESHOLD, a.vacations);
  return {
    days,
    timeline,
    streak: timeline.state,
    badges: badges({
      sessions: a.sessions,
      medals: medalFacts(a.results),
      bests: bestEvents(a.results),
      checks: a.checks,
      streak: timeline.steps,
      played: playedFacts(a.results, a.checks),
      games: games.map((g) => g.id),
      gamesFrom: badgeFrom,
      puzzleDays: a.puzzleDays ?? [],
    }),
    tally: medalTally(a.results),
  };
}
