// Harp strings: plucked strings with a gentle start.

import type { ThemeDefinition } from '../../engine.ts';
import { cues } from './cues.ts';

export const theme: ThemeDefinition = {
  room: {
    seconds: 1.0,
    soften: 0.25,
    wet: { tap: 0.02, board: 0.035, tick: 0.035, right: 0.07, wrong: 0.08, other: 0.17 },
  },
  trims: {
    tap: 0.285,
    board: 0.264,
    right: 0.536,
    wrong: 0.465,
    tick: 0.546,
    go: 0.366,
    part: 0.355,
    done: 0.602,
    best: 0.559,
    plan: 0.515,
  },
  cues,
};
