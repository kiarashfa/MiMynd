// A size ladder for games that grow with you: the suggested size moves up one step after two
// strong runs at the current size, and down one step after two weak ones. Runs at other sizes
// (played by choice) do not move it.

export interface LadderRun {
  size: number;
  /** Share right, 0 to 1. */
  score: number;
}

export function ladderSize<S extends number>(
  sizes: readonly S[],
  runs: readonly LadderRun[],
  grow: number,
  shrink: number,
): S {
  let index = 0;
  let recent: number[] = [];
  for (const run of runs) {
    if (run.size !== sizes[index]) continue;
    recent.push(run.score);
    if (recent.length < 2) continue;
    const [a, b] = recent.slice(-2) as [number, number];
    if (a >= grow && b >= grow && index < sizes.length - 1) {
      index += 1;
      recent = [];
    } else if (a < shrink && b < shrink && index > 0) {
      index -= 1;
      recent = [];
    }
  }
  return sizes[index] as S;
}
