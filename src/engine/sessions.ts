// Practice days, weeks and when a self-check is due. Days are local calendar dates (YYYY-MM-DD).

/** Weekday index, 0 = Sunday ... 6 = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

function parse(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}

function format(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  const date = parse(day);
  date.setUTCDate(date.getUTCDate() + n);
  return format(date);
}

/** The seven dates of the week that holds `day`, starting on `weekStart`. */
export function weekOf(day: string, weekStart: Weekday): string[] {
  const offset = (parse(day).getUTCDay() - weekStart + 7) % 7;
  const first = addDays(day, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

/** Completed sessions since the last self-check (all of them when there was none). */
export function sessionsSinceCheck(
  sessionTimes: readonly number[],
  checkTimes: readonly number[],
): number {
  const last = checkTimes.length ? Math.max(...checkTimes) : -Infinity;
  return sessionTimes.filter((t) => t > last).length;
}

export const CHECK_EVERY = 5;

export function checkDue(sessionTimes: readonly number[], checkTimes: readonly number[]): boolean {
  return sessionsSinceCheck(sessionTimes, checkTimes) >= CHECK_EVERY;
}

/** The first day of the week for a locale: from Intl when the browser knows it, else Monday. */
/** For browsers that do not say: languages whose week does not start on Monday. */
const WEEK_START: Record<string, Weekday> = { fa: 6 };

export function localeWeekStart(locale: string): Weekday {
  try {
    const info = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const first = info.getWeekInfo?.().firstDay ?? info.weekInfo?.firstDay;
    if (first) return (first % 7) as Weekday;
  } catch {
    // Fall through to what is known here.
  }
  return WEEK_START[locale.split('-')[0] ?? ''] ?? 1;
}
