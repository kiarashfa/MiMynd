// Felt piano: close, soft and warm.

import type { ThemeDefinition } from '../../engine.ts';
import { cues } from './cues.ts';

export const theme: ThemeDefinition = {
  room: {
    seconds: 1.2,
    soften: 0.2,
    wet: { tap: 0.025, board: 0.04, tick: 0.03, right: 0.03, wrong: 0.09, other: 0.18 },
  },
  trims: {
    tap: 0.15,
    board: 0.154,
    right: 0.363,
    wrong: 0.324,
    tick: 0.301,
    go: 0.273,
    part: 0.235,
    done: 0.374,
    best: 0.447,
    plan: 0.506,
  },
  cues,
};
