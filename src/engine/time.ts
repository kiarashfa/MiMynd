// Calendar helpers. Days are the user's local calendar days: a practice day, a streak week and the
// daily puzzle all roll over at local midnight.

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** The local calendar date of `date` as YYYY-MM-DD. */
export function localDate(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Minutes east of UTC at `date` (UTC+2 is 120). */
export function tzOffsetMin(date: Date): number {
  return -date.getTimezoneOffset() || 0;
}
