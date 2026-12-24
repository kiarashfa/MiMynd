// Whether a finished run was really played. A run that fails is still stored, so the day counts,
// but it never reaches personal bests, levels or the Brain Profile (`ok: false`). The rules are
// lenient on purpose: they catch a run where nothing was answered, everything was tapped or the
// whole thing was rushed through, never a run that only went badly.

/** N-Back: at least a third of the matches caught, and at most half of the others pressed. */
export function nBackCounts(score: {
  hits: number;
  misses: number;
  falseAlarms: number;
  correctRejections: number;
}): boolean {
  const matches = score.hits + score.misses;
  const others = score.falseAlarms + score.correctRejections;
  return score.hits >= Math.ceil(matches / 3) && score.falseAlarms <= others / 2;
}

/** Spatial Span: at least one sequence repeated in either direction. */
export const spanCounts = (forward: number | undefined, backward: number | undefined): boolean =>
  (forward ?? 0) > 0 || (backward ?? 0) > 0;

/** Word, name and picture recall: at least one thing remembered. */
export const recallCounts = (found: number): boolean => found > 0;

/** Faster than this per circle is not a person finding and tapping it. */
export const TRAIL_MIN_MS_PER_NODE = 150;

/** Trail Making: every part played took a believable time, without tapping around for the path. */
export function trailCounts(
  parts: readonly { ms: number; errors: number; nodes: number }[],
): boolean {
  return parts.every((p) => p.ms >= p.nodes * TRAIL_MIN_MS_PER_NODE && p.errors <= p.nodes / 2);
}

/** Visual Search: below this share of first taps on the target, rings were tapped blindly. */
export const SEARCH_MIN_FIRST_TRY = 0.25;

export const searchCounts = (firstTry: number): boolean => firstTry >= SEARCH_MIN_FIRST_TRY;

/** Self-check color lists: faster than this per word is not reading or naming aloud. */
export const STROOP_MIN_MS_PER_ITEM = 250;

export const stroopCounts = (ms: number, items: number): boolean =>
  ms >= items * STROOP_MIN_MS_PER_ITEM;

/** Rule Switch: No or Yes is right half of the time by luck, and nobody reads and answers faster. */
export const SWITCH_MIN_ACCURACY = 0.65;
export const SWITCH_MIN_MS = 300;

export const switchCounts = (accuracy: number, ms: number | undefined): boolean =>
  accuracy >= SWITCH_MIN_ACCURACY && ms !== undefined && ms >= SWITCH_MIN_MS;
