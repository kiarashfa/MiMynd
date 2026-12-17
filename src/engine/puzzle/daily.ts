// Which puzzle a calendar day has. The same local date gives the same puzzle for everyone, on any
// device, offline. A day's puzzle must never change once it has been played, so generators are
// versioned: a change to a generator ships as a new version with a start date, and older dates
// keep using the version they had.

export type PuzzleKind = 'target' | 'sudoku4' | 'pattern' | 'path' | 'sudoku6';

export interface DailyPuzzle {
  day: string;
  kind: PuzzleKind;
  /** The harder variant of the kind (Friday and Sunday). */
  hard: boolean;
  version: number;
  seed: string;
}

/** Generator versions and the first day each one applies to, oldest first. */
export const VERSIONS: readonly { version: number; from: string }[] = [
  { version: 1, from: '2000-01-01' },
];

/** Sunday first, as Date.getUTCDay() counts. */
const WEEK: readonly { kind: PuzzleKind; hard: boolean }[] = [
  { kind: 'pattern', hard: true },
  { kind: 'target', hard: false },
  { kind: 'sudoku4', hard: false },
  { kind: 'pattern', hard: false },
  { kind: 'path', hard: false },
  { kind: 'target', hard: true },
  { kind: 'sudoku6', hard: false },
];

export function weekday(day: string): number {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function versionFor(day: string): number {
  let version = (VERSIONS[0] as { version: number }).version;
  for (const v of VERSIONS) if (day >= v.from) version = v.version;
  return version;
}

export function puzzleFor(day: string): DailyPuzzle {
  const { kind, hard } = WEEK[weekday(day)] as { kind: PuzzleKind; hard: boolean };
  const version = versionFor(day);
  return {
    day,
    kind,
    hard,
    version,
    seed: `puzzle:v${version}:${kind}:${hard ? 'h' : 'n'}:${day}`,
  };
}

/** The given day and the days before it, newest first. */
export function recentDays(today: string, count: number): string[] {
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(y, m - 1, d - i));
    return date.toISOString().slice(0, 10);
  });
}
