// The ten sounds of this theme: rounded notes, and rolled chords to end on.

import type { Human } from '../../engine.ts';
import type { Cues } from '../../moments.ts';
import { instrument } from './instrument.ts';

export function cues(human: Human): Cues {
  const { note, chord } = instrument(human);
  const STEPS = [0, 110, -70, 50, -130, 170, 20, -40, 90, -100];
  const step = (i: number) => Math.pow(2, (STEPS[i % STEPS.length] as number) / 1200);
  return {
    tap(c, o, t) {
      note(c, o, t, 587 * step(human.next()), {
        hold: 0.035,
        fall: 0.07,
        soft: 0.6,
        ring: 0.3,
        a: 0.005,
      });
    },
    board(c, o, t) {
      note(c, o, t, 440 * step(human.next() * 3 + 2), {
        hold: 0.06,
        fall: 0.09,
        soft: 0.75,
        ring: 0.45,
        a: 0.006,
      });
    },
    right(c, o, t) {
      note(c, o, t, 523, { g: 0.75, hold: 0.035, fall: 0.04, ring: 0.4, a: 0.006 });
      note(c, o, t + 0.05, 784, { hold: 0.045, fall: 0.055, ring: 0.4, a: 0.007 });
    },
    wrong(c, o, t) {
      note(c, o, t, 466, { g: 0.9, hold: 0.12, fall: 0.08, soft: 0.55, ring: 0.6, a: 0.018 });
      note(c, o, t + 0.15, 415, {
        g: 0.8,
        hold: 0.16,
        fall: 0.16,
        soft: 0.55,
        ring: 0.7,
        a: 0.018,
      });
    },
    tick(c, o, t) {
      note(c, o, t, 523, { hold: 0.025, fall: 0.06, soft: 0.6, ring: 0.3, a: 0.005 });
    },
    go(c, o, t) {
      chord(c, o, t, [392, 587, 784], 0.016, { g: 0.8, hold: 0.45, fall: 0.35, ring: 1.3 });
    },
    part(c, o, t) {
      note(c, o, t, 659, { g: 0.8, hold: 0.2, fall: 0.12, ring: 0.9 });
      note(c, o, t + 0.2, 440, { hold: 0.45, fall: 0.3, ring: 1.3 });
    },
    done(c, o, t) {
      note(c, o, t, 262, { g: 0.55, hold: 1.2, fall: 0.6, ring: 2.2, a: 0.014 });
      chord(c, o, t + 0.02, [349, 440, 523, 659], 0.055, { g: 0.6, hold: 1.1, fall: 0.6, ring: 2 });
    },
    best(c, o, t) {
      chord(c, o, t, [330, 392, 494, 587], 0.09, { g: 0.55, hold: 0.75, fall: 0.25, ring: 1.6 });
      note(c, o, t + 0.66, 262, { g: 0.55, hold: 1.2, fall: 0.6, ring: 2.3, a: 0.014 });
      chord(c, o, t + 0.68, [392, 523, 659, 784], 0.04, {
        g: 0.55,
        hold: 1.1,
        fall: 0.6,
        ring: 2.1,
      });
    },
    plan(c, o, t) {
      note(c, o, t, 233, { g: 0.55, hold: 0.85, fall: 0.2, ring: 1.8, a: 0.014 });
      chord(c, o, t + 0.02, [349, 440, 587], 0.06, { g: 0.55, hold: 0.82, fall: 0.2, ring: 1.6 });
      note(c, o, t + 0.92, 262, { g: 0.55, hold: 0.8, fall: 0.2, ring: 1.8, a: 0.014 });
      chord(c, o, t + 0.94, [392, 494, 659], 0.05, { g: 0.55, hold: 0.77, fall: 0.2, ring: 1.6 });
      note(c, o, t + 1.82, 349, { g: 0.55, hold: 1.6, fall: 0.9, ring: 3, a: 0.014 });
      chord(c, o, t + 1.84, [440, 523, 659, 784], 0.085, {
        g: 0.5,
        hold: 1.5,
        fall: 0.9,
        ring: 2.8,
      });
    },
  };
}
