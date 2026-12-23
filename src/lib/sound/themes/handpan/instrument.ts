// Tuned steel under soft fingers: every tone field carries its note, the octave and the twelfth,
// each as a slightly split pair that beats. Neighbouring fields answer quietly.

import { hiss, partial, type Human } from '../../engine.ts';

// The fields of the instrument (D minor), for sympathetic resonance.
const SCALE = [294, 440, 466, 523, 587, 659, 698, 784, 880];

export interface Strike {
  g?: number;
  /** How long the steel would sing. */
  ring?: number;
  /** Damped by the other hand after this long. */
  hold?: number;
  fall?: number;
  /** How bright the shell and fingertip are. */
  steel?: number;
  /** How much of the hollow body sounds. */
  palm?: number;
  a?: number;
}

export function instrument(human: Human) {
  // ring: how long the steel would sing. hold and fall: damping by hand, for short sounds.
  function note(
    c: BaseAudioContext,
    o: AudioNode,
    t: number,
    f: number,
    { g = 1, ring = 2.5, hold, fall = 0.15, steel = 1, palm = 1, a = 0.004 }: Strike = {},
  ) {
    const when = t + human.late();
    const base = f * human.cents(4);
    // high notes are struck more gently, so they never turn sharp
    const bite = Math.min(1, 600 / f);
    const stopAt = when + (hold === undefined ? ring + 0.1 : hold + fall);

    const soften = c.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 6000;
    soften.Q.value = 0.4;
    let out: AudioNode = o;
    if (hold !== undefined) {
      const damper = c.createGain();
      damper.gain.setValueAtTime(1, when);
      damper.gain.setValueAtTime(1, when + hold);
      damper.gain.exponentialRampToValueAtTime(0.004, stopAt);
      damper.gain.linearRampToValueAtTime(0, stopAt + 0.01);
      damper.connect(o);
      out = damper;
    }
    soften.connect(out);

    // the slow shiver of the upper partials, as energy moves around the steel
    const shimmer = c.createGain();
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 3.6 + human.rand() * 1.2;
    depth.gain.value = 0.22;
    lfo.connect(depth).connect(shimmer.gain);
    shimmer.connect(soften);
    lfo.start(when);
    lfo.stop(stopAt + 0.05);

    // ratio, level, share of the ring, split in Hz
    const tuned: [number, number, number, number, AudioNode][] = [
      [1, 1, 1, 0.9, soften],
      [2, 0.92, 0.82, 1.9, shimmer],
      [3, 0.6, 0.66, 3.1, shimmer],
    ];
    for (const [r, level, share, split, into] of tuned) {
      const d = ring * share;
      partial(c, into, when, base * r, { g: 0.2 * g * level, a, d, knee: 0.62 });
      // the second half of the pair arrives a moment later, so the note blooms
      partial(c, into, when, base * r + split, {
        g: 0.08 * g * level,
        a: r === 1 ? a * 3 : 0.05,
        d,
      });
    }
    // shell modes: not in tune with the note, brief, the sound of metal being touched
    const shell: [number, number, number, number][] = [
      [4.16, 0.34, 0.42, 7],
      [5.43, 0.22, 0.26, 0],
      [6.79, 0.13, 0.16, 0],
      [8.21, 0.07, 0.1, 0],
    ];
    shell.forEach(([r, level, d, split]) => {
      const fr = base * r;
      if (fr > 7000) return;
      const options = { g: 0.2 * g * level * steel * bite, a: 0.0015, d: Math.min(d, ring) };
      partial(c, soften, when, fr, options);
      if (split) partial(c, soften, when, fr + split, { ...options, g: options.g * 0.6 });
    });
    // neighbouring fields that share a partial with this note hum along
    if (ring > 0.8) {
      for (const n of SCALE) {
        if (Math.abs(n - f) < 2) continue;
        for (const [mine, theirs] of [
          [3, 2],
          [2, 3],
          [3, 1],
        ]) {
          if (Math.abs(f * mine - n * theirs) / (f * mine) < 0.008) {
            partial(c, soften, when, n * theirs * human.cents(3) + 0.7, {
              g: 0.012 * g,
              a: 0.11,
              d: ring * 0.8,
            });
          }
        }
      }
    }
    // the hollow body underneath
    partial(c, out, when, 232, { g: 0.045 * g * palm, a: 0.005, d: 0.09 });
    // fingertip on steel
    hiss(c, out, when, {
      f: 3100,
      q: 1.3,
      g: 0.16 * g * steel * bite,
      a: 0.0012,
      d: 0.012,
      offset: human.rand(),
    });
    hiss(c, out, when, {
      type: 'lowpass',
      f: 900,
      q: 0.6,
      g: 0.05 * g * palm,
      a: 0.003,
      d: 0.022,
      offset: human.rand(),
    });
  }

  return { note };
}
