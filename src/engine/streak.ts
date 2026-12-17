// The gentle streak: weeks in a row with at least `threshold` practice days. A missed day never
// matters, a missed week only resets the count (never badges or progress), and vacation weeks are
// skipped: they neither count nor break the streak. The current week keeps the streak alive while
// it is still possible.

import { addDays, weekOf, type Weekday } from './sessions.ts';

export const DEFAULT_THRESHOLD = 3;

export interface Vacation {
  from: string;
  /** Last day; open-ended when missing. */
  to?: string;
}

export interface StreakState {
  /** Weeks in a row, including this week once it qualifies. */
  current: number;
  best: number;
  /** Practice days so far this week. */
  thisWeek: number;
  /** Days still needed this week. */
  needed: number;
  qualified: boolean;
  onVacation: boolean;
}

/** One qualifying week: the day it reached the threshold and the run length then. */
export interface StreakStep {
  day: string;
  run: number;
}

const inVacation = (day: string, vacations: readonly Vacation[]) =>
  vacations.some((v) => day >= v.from && (v.to === undefined || day <= v.to));

export function streakTimeline(
  days: ReadonlySet<string>,
  today: string,
  weekStart: Weekday,
  threshold = DEFAULT_THRESHOLD,
  vacations: readonly Vacation[] = [],
): { steps: StreakStep[]; state: StreakState } {
  const sorted = [...days].filter((d) => d <= today).sort();
  const thisWeek = weekOf(today, weekStart);
  const thisCount = thisWeek.filter((d) => days.has(d)).length;
  const onVacation = inVacation(today, vacations);
  const steps: StreakStep[] = [];
  let run = 0;
  let best = 0;
  if (sorted.length) {
    let week = weekOf(sorted[0] as string, weekStart);
    while ((week[0] as string) < (thisWeek[0] as string)) {
      const practiced = week.filter((d) => days.has(d)).sort();
      const vacation = week.some((d) => inVacation(d, vacations));
      if (practiced.length >= threshold) {
        run += 1;
        steps.push({ day: practiced[threshold - 1] as string, run });
      } else if (!vacation) run = 0;
      best = Math.max(best, run);
      week = weekOf(addDays(week[0] as string, 7), weekStart);
    }
  }
  const qualified = thisCount >= threshold;
  let current = run;
  if (qualified) {
    current = run + 1;
    const practiced = thisWeek.filter((d) => days.has(d)).sort();
    steps.push({ day: practiced[threshold - 1] as string, run: current });
  }
  best = Math.max(best, current);
  return {
    steps,
    state: {
      current,
      best,
      thisWeek: thisCount,
      needed: Math.max(0, threshold - thisCount),
      qualified,
      onVacation,
    },
  };
}

export function streak(
  days: ReadonlySet<string>,
  today: string,
  weekStart: Weekday,
  threshold = DEFAULT_THRESHOLD,
  vacations: readonly Vacation[] = [],
): StreakState {
  return streakTimeline(days, today, weekStart, threshold, vacations).state;
}
