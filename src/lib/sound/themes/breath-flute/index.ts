// Breath flute: air, soft harmonics and slow phrases.

import type { ThemeDefinition } from '../../engine.ts';
import { cues } from './cues.ts';

export const theme: ThemeDefinition = {
  room: {
    seconds: 1.9,
    soften: 0.25,
    wet: { tap: 0.018, board: 0.03, tick: 0.04, right: 0.07, wrong: 0.11, other: 0.27 },
  },
  trims: {
    tap: 0.862,
    board: 0.963,
    right: 0.327,
    wrong: 0.296,
    tick: 0.316,
    go: 0.311,
    part: 0.297,
    done: 0.406,
    best: 0.434,
    plan: 0.565,
  },
  cues,
};
