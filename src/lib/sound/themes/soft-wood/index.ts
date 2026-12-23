// Soft wood: marimba and wood blocks.

import type { ThemeDefinition } from '../../engine.ts';
import { cues } from './cues.ts';

export const theme: ThemeDefinition = {
  trims: {
    tap: 0.188,
    board: 0.196,
    right: 0.315,
    wrong: 0.365,
    tick: 0.352,
    go: 0.322,
    part: 0.416,
    done: 0.386,
    best: 0.357,
    plan: 0.361,
  },
  cues,
};
