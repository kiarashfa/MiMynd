// The ten sounds of this theme: short, warm and dry.

import type { Cues } from '../../moments.ts';
import { instrument } from './instrument.ts';

export function cues(): Cues {
  const { wood } = instrument();
  // Small fixed pitch offsets (cents), so repeated taps never sound mechanical.
  const CENTS = [0, 110, -70, 50, -130, 170, 20, -40, 90, -100];
  const ratio = (cents: number) => Math.pow(2, cents / 1200);
  let taps = 0;
  let boards = 0;
  const vary = {
    tap: () => ratio(CENTS[taps++ % CENTS.length] as number),
    board: () => ratio(CENTS[(boards++ * 3 + 2) % CENTS.length] as number),
  };
  return {
    tap(c, o, t) {
      wood(c, o, t, 880 * vary.tap(), 0.055, 1, 0.003, 0.8);
    },
    board(c, o, t) {
      wood(c, o, t, 587 * vary.board(), 0.09, 1, 0.004, 0.9);
    },
    right(c, o, t) {
      wood(c, o, t, 784, 0.1, 0.8);
      wood(c, o, t + 0.075, 1175, 0.16, 1);
    },
    wrong(c, o, t) {
      wood(c, o, t, 440, 0.13, 0.9, 0.014, 0.35);
      wood(c, o, t + 0.13, 370, 0.2, 0.8, 0.014, 0.35);
    },
    tick(c, o, t) {
      wood(c, o, t, 1047, 0.045, 1, 0.002, 1.3);
    },
    go(c, o, t) {
      wood(c, o, t, 1047, 0.26, 0.9);
      wood(c, o, t, 1568, 0.3, 0.7);
    },
    part(c, o, t) {
      wood(c, o, t, 784, 0.14, 1);
      wood(c, o, t + 0.16, 587, 0.22, 0.9);
    },
    done(c, o, t) {
      [523, 659, 784].forEach((f, i) => wood(c, o, t + i * 0.11, f, 0.2, 0.85));
      wood(c, o, t + 0.33, 1047, 0.5, 1);
    },
    best(c, o, t) {
      [784, 988, 1175].forEach((f, i) => wood(c, o, t + i * 0.085, f, 0.18, 0.8));
      wood(c, o, t + 0.255, 1568, 0.22, 0.9);
      wood(c, o, t + 0.43, 1319, 0.16, 0.7);
      wood(c, o, t + 0.53, 1568, 0.55, 1);
    },
    plan(c, o, t) {
      [523, 784, 659, 1047].forEach((f, i) => wood(c, o, t + i * 0.15, f, 0.26, 0.8));
      [523, 659, 784, 1047].forEach((f, i) =>
        wood(c, o, t + 0.68 + i * 0.012, f, 0.9, 0.55, 0.006, 0.6),
      );
    },
  };
}
