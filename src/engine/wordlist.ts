// Word-List Recall as a game: study a list for a set time, then write down every word you can.
// Lists come in three sizes with four seconds of study per word. The suggested size grows when
// the last two lists of the current size were mostly remembered, and shrinks after two weak ones.

import { ladderSize } from './ladder.ts';

export const SIZES = [10, 20, 30] as const;
export type ListSize = (typeof SIZES)[number];

export const STUDY_MS_PER_WORD = 4000;
/** Relaxed pace gives half as much time again. */
export const RELAXED_FACTOR = 1.5;

export const studyMs = (size: number, pace: 'standard' | 'relaxed') =>
  size * STUDY_MS_PER_WORD * (pace === 'relaxed' ? RELAXED_FACTOR : 1);

export const GROW_AT = 0.8;
export const SHRINK_AT = 0.4;

/** The size to offer next, from past runs (oldest first) as size and words found. */
export function suggestedSize(runs: readonly { size: number; found: number }[]): ListSize {
  return ladderSize(
    SIZES,
    runs.map((r) => ({ size: r.size, score: r.found / r.size })),
    GROW_AT,
    SHRINK_AT,
  );
}
