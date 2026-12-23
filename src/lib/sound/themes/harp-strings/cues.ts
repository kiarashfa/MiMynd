// The ten sounds of this theme: soft plucks, and slow rolled endings.

import type { Human } from '../../engine.ts';
import type { Cues } from '../../moments.ts';
import { instrument } from './instrument.ts';

export function cues(human: Human): Cues {
  const { pluck, roll } = instrument(human);
  const TAPS = [440, 494, 554, 440, 587, 494];
  const BOARDS = [415, 440, 392, 494];
  return {
    tap(c, o, t) {
      const i = human.next();
      pluck(c, o, t, TAPS[i % TAPS.length]!, 0.12, { a: 0.006, seed: i % 6 });
    },
    board(c, o, t) {
      const i = human.next();
      pluck(c, o, t, BOARDS[i % BOARDS.length]!, 0.2, { a: 0.008, seed: i % 4 });
    },
    right(c, o, t) {
      pluck(c, o, t, 440, 0.25, { g: 0.8 });
      pluck(c, o, t + 0.07, 659, 0.34, { seed: 2 });
    },
    wrong(c, o, t) {
      pluck(c, o, t, 415, 0.26, { a: 0.016, tone: 1800 });
      pluck(c, o, t + 0.16, 370, 0.4, { g: 0.9, a: 0.016, tone: 1800, seed: 3 });
    },
    tick(c, o, t) {
      pluck(c, o, t, 587, 0.13, { pos: 0.45, a: 0.006 });
    },
    go(c, o, t) {
      roll(c, o, t, [330, 494, 659], 0.032, 1.1, { g: 0.8 });
    },
    part(c, o, t) {
      pluck(c, o, t, 587, 0.6, { g: 0.9 });
      pluck(c, o, t + 0.22, 440, 0.95, { seed: 2 });
    },
    done(c, o, t) {
      roll(c, o, t, [330, 440, 554, 659], 0.15, 1.7, { g: 0.7 });
      pluck(c, o, t + 0.66, 494, 1.8, { g: 0.6, seed: 7 });
    },
    best(c, o, t) {
      roll(c, o, t, [294, 370, 440, 587, 740], 0.11, 1.8, { g: 0.6 });
      roll(c, o, t + 0.72, [370, 440, 587], 0.035, 2.2, { g: 0.55, a: 0.012 });
    },
    plan(c, o, t) {
      roll(c, o, t, [392, 494, 587, 494], 0.19, 1.6, { g: 0.65 });
      roll(c, o, t + 0.86, [330, 440, 554, 440], 0.19, 1.6, { g: 0.65 });
      roll(c, o, t + 1.72, [294, 370, 440, 587, 740], 0.07, 2.8, { g: 0.55, a: 0.012 });
    },
  };
}
