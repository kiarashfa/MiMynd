// Speed Math scoring. Medals use fixed targets in seconds per problem, kept per format and input
// method, so a medal always means the same thing. Accuracy is reported on its own and never lowers
// a medal; a wrong answer only costs the time it takes to fix it.

export type Medal = 'gold' | 'silver' | 'bronze';
/** `touch` is the on-screen keypad (by finger or mouse), `keyboard` a physical keyboard. */
export type InputMethod = 'touch' | 'keyboard';
export type Pace = 'standard' | 'relaxed';
export type Format = 'sheet' | 'cards';

export interface Targets {
  gold: number;
  silver: number;
  bronze: number;
}

/**
 * Gold, in seconds per problem. Silver and bronze follow the book's 1 : 1.5 : 2 ratio.
 *
 * Gold is a quick, steady adult pace on these problems: about 1.3 s from seeing a problem to the
 * first typed digit (young adults on a mixed set of the same sizes, typed answers), plus the
 * second digit that about half the answers need (about 0.28 s per keystroke on a keyboard, about
 * 0.39 s per press on a phone keypad). Adults in their late sixties average about 2.6 s to the
 * first digit on the same task, which earns bronze; Relaxed pace moves every target up by half.
 */
export const GOLD_SECONDS: Record<Format, Record<InputMethod, number>> = {
  sheet: { touch: 1.7, keyboard: 1.5 },
  cards: { touch: 1.7, keyboard: 1.5 },
};

/** Relaxed pace gives more time for every medal. */
export const RELAXED_SCALE = 1.5;

/** Faster than this per problem is not a real run (a stuck key, a test script). */
export const MIN_MS_PER_PROBLEM = 300;

export function targetsFor(format: Format, input: InputMethod, pace: Pace = 'standard'): Targets {
  const gold = GOLD_SECONDS[format][input] * (pace === 'relaxed' ? RELAXED_SCALE : 1);
  return { gold, silver: gold * 1.5, bronze: gold * 2 };
}

export function medalFor(secondsPerProblem: number, targets: Targets): Medal | null {
  if (secondsPerProblem <= targets.gold) return 'gold';
  if (secondsPerProblem <= targets.silver) return 'silver';
  if (secondsPerProblem <= targets.bronze) return 'bronze';
  return null;
}

/** One answered problem: how many wrong tries it had and which input entered its digits. */
export interface AnswerRecord {
  wrong: number;
  input: InputMethod;
}

export interface RunSummary {
  count: number;
  /** Time on the clock, pauses excluded. */
  activeMs: number;
  secondsPerProblem: number;
  /** Share of problems right on the first try, 0 to 1. */
  firstTry: number;
  wrong: number;
  input: InputMethod;
  pauses: number;
  valid: boolean;
}

export function summarizeRun(
  answers: readonly AnswerRecord[],
  activeMs: number,
  pauses: number,
): RunSummary {
  const count = answers.length;
  const wrong = answers.reduce((sum, a) => sum + a.wrong, 0);
  const firstTry = count ? answers.filter((a) => a.wrong === 0).length / count : 0;
  const touches = answers.filter((a) => a.input === 'touch').length;
  const input: InputMethod = touches * 2 >= count ? 'touch' : 'keyboard';
  const valid = count > 0 && Number.isFinite(activeMs) && activeMs / count >= MIN_MS_PER_PROBLEM;
  return {
    count,
    activeMs: Math.round(activeMs),
    secondsPerProblem: count ? activeMs / count / 1000 : 0,
    firstTry,
    wrong,
    input,
    pauses,
    valid,
  };
}

/** m:ss, for times on the result screen. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
