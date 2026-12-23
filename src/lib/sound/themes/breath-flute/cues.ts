// The ten sounds of this theme: air, key taps and slow phrases.

import type { Human } from '../../engine.ts';
import type { Cues } from '../../moments.ts';
import { instrument } from './instrument.ts';

export function cues(human: Human): Cues {
  const { blow, key } = instrument(human);
  // Tap pitches move inside a narrow band (cents).
  const STEPS = [0, 110, -70, 50, -130, 170, 20, -40, 90, -100];
  const step = (i: number) => Math.pow(2, (STEPS[i % STEPS.length] as number) / 1200);
  return {
    tap(c, o, t) {
      key(c, o, t, 880 * step(human.next()), 0.042);
    },
    board(c, o, t) {
      key(c, o, t, 587 * step(human.next() * 3 + 2), 0.075);
    },
    right(c, o, t) {
      blow(
        c,
        o,
        t,
        [
          [587, 0.07],
          [880, 0.1],
        ],
        0.9,
        { a: 0.025, r: 0.13 },
      );
    },
    wrong(c, o, t) {
      blow(
        c,
        o,
        t,
        [
          [440, 0.14],
          [392, 0.2],
        ],
        0.9,
        { a: 0.06, r: 0.22, sustain: 0.6 },
      );
    },
    tick(c, o, t) {
      blow(c, o, t, [[587, 0.035]], 1, { a: 0.012, r: 0.07 });
    },
    go(c, o, t) {
      blow(c, o, t, [[880, 0.3]], 0.9, { a: 0.045, r: 0.35 });
    },
    part(c, o, t) {
      blow(
        c,
        o,
        t,
        [
          [659, 0.2],
          [494, 0.35],
        ],
        0.9,
        { a: 0.05, r: 0.35 },
      );
    },
    done(c, o, t) {
      blow(
        c,
        o,
        t,
        [
          [880, 0.24],
          [740, 0.24],
          [587, 0.7],
        ],
        0.8,
        { r: 0.7 },
      );
    },
    best(c, o, t) {
      blow(
        c,
        o,
        t,
        [
          [587, 0.3],
          [659, 0.22],
          [880, 0.95],
        ],
        0.75,
        { r: 0.8 },
      );
      blow(c, o, t + 0.54, [[740, 0.93]], 0.45, { a: 0.18, r: 0.8 });
    },
    plan(c, o, t) {
      blow(
        c,
        o,
        t,
        [
          [659, 0.4],
          [740, 0.3],
          [587, 1.6],
        ],
        0.65,
        { a: 0.09, r: 1.1 },
      );
      blow(c, o, t + 0.45, [[440, 1.85]], 0.45, { a: 0.3, r: 1.1 });
      blow(c, o, t + 1.0, [[880, 1.3]], 0.3, { a: 0.4, r: 1.1 });
    },
  };
}
