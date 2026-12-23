// Handpan: struck tuned steel.

import type { ThemeDefinition } from '../../engine.ts';
import { cues } from './cues.ts';

export const theme: ThemeDefinition = {
  room: {
    seconds: 1.5,
    soften: 0.3,
    wet: { tap: 0.02, board: 0.035, tick: 0.03, right: 0.06, wrong: 0.07, other: 0.2 },
  },
  trims: {
    tap: 0.082,
    board: 0.103,
    right: 0.181,
    wrong: 0.212,
    tick: 0.19,
    go: 0.239,
    part: 0.206,
    done: 0.426,
    best: 0.429,
    plan: 0.432,
  },
  cues,
};
