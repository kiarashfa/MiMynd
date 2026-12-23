// The ten sounds of this theme: struck steel in a quiet minor mood.

import type { Human } from '../../engine.ts';
import type { Cues } from '../../moments.ts';
import { instrument } from './instrument.ts';

export function cues(human: Human): Cues {
  const { note } = instrument(human);
  const TAPS = [523, 587, 659, 523, 698, 587];
  const BOARDS = [440, 466, 392, 523];
  return {
    tap(c, o, t) {
      note(c, o, t, TAPS[human.next() % TAPS.length]!, {
        ring: 0.9,
        hold: 0.05,
        fall: 0.15,
        steel: 1.2,
      });
    },
    board(c, o, t) {
      note(c, o, t, BOARDS[human.next() % BOARDS.length]!, {
        ring: 1,
        hold: 0.06,
        fall: 0.17,
        palm: 1.4,
      });
    },
    right(c, o, t) {
      note(c, o, t, 587, { g: 0.75, ring: 1.1, hold: 0.09, fall: 0.14, steel: 0.8 });
      note(c, o, t + 0.07, 880, { ring: 1.2, hold: 0.14, fall: 0.22, steel: 0.6 });
    },
    wrong(c, o, t) {
      note(c, o, t, 466, { ring: 1, hold: 0.13, fall: 0.1, steel: 0.4, palm: 1.6, a: 0.01 });
      note(c, o, t + 0.17, 440, {
        g: 0.85,
        ring: 1.2,
        hold: 0.18,
        fall: 0.24,
        steel: 0.4,
        palm: 1.3,
        a: 0.01,
      });
    },
    tick(c, o, t) {
      note(c, o, t, 659, { ring: 0.6, hold: 0.03, fall: 0.11, steel: 0.9 });
    },
    go(c, o, t) {
      note(c, o, t, 587, { ring: 3.3 });
      note(c, o, t + 0.014, 440, { g: 0.5, ring: 2.9, steel: 0.5, palm: 0.4 });
    },
    part(c, o, t) {
      note(c, o, t, 880, { g: 0.75, ring: 1.3, steel: 0.8 });
      note(c, o, t + 0.22, 587, { ring: 2.9 });
    },
    done(c, o, t) {
      [440, 523, 587, 659].forEach((f, i) => note(c, o, t + i * 0.17, f, { g: 0.55, ring: 3 }));
      note(c, o, t + 0.78, 440, { g: 0.7, ring: 4.1 });
    },
    best(c, o, t) {
      [440, 587, 659, 698].forEach((f, i) => note(c, o, t + i * 0.14, f, { g: 0.5, ring: 2.7 }));
      note(c, o, t + 0.64, 880, { g: 0.5, ring: 3.1, steel: 0.8 });
      note(c, o, t + 1.04, 587, { g: 0.7, ring: 3.9 });
      note(c, o, t + 1.055, 440, { g: 0.45, ring: 3.9, steel: 0.5, palm: 0.4 });
    },
    plan(c, o, t) {
      const line: [number, number][] = [
        [0, 392],
        [0.23, 466],
        [0.46, 587],
        [0.8, 523],
        [1.03, 440],
        [1.26, 523],
        [1.6, 698],
        [1.83, 659],
      ];
      line.forEach(([at, f]) => note(c, o, t + at, f, { g: 0.45, ring: 2.5 }));
      note(c, o, t + 2.3, 587, { g: 0.65, ring: 4 });
      note(c, o, t + 2.315, 440, { g: 0.5, ring: 4, steel: 0.5, palm: 0.4 });
      note(c, o, t + 2.33, 294, { g: 0.4, ring: 3.6, steel: 0.4, palm: 0.3 });
    },
  };
}
