// A muted upright: three strings a note, the thud of felt and a damper that stops short sounds.

import { hiss, partial, type Human } from '../../engine.ts';

export interface Strike {
  g?: number;
  /** Seconds until the damper falls. */
  hold?: number;
  /** How long the damper takes to silence the string. */
  fall?: number;
  soft?: number;
  ring?: number;
  a?: number;
}

export function instrument(human: Human) {
  // hold: seconds until the damper falls; fall: how long it takes to silence the string.
  function note(
    c: BaseAudioContext,
    o: AudioNode,
    t: number,
    f: number,
    { g = 1, hold = 1, fall = 0.4, soft = 0.8, ring = 2, a = 0.009 }: Strike = {},
  ) {
    const when = t + human.late();
    const base = f * human.cents(3);
    const damper = c.createGain();
    const end = when + hold + fall;
    damper.gain.setValueAtTime(1, when);
    damper.gain.setValueAtTime(1, when + hold);
    damper.gain.exponentialRampToValueAtTime(0.003, end);
    damper.gain.linearRampToValueAtTime(0, end + 0.01);
    const wood = c.createBiquadFilter();
    wood.type = 'peaking';
    wood.frequency.value = 520;
    wood.gain.value = 2.5;
    wood.Q.value = 0.9;
    const felt = c.createBiquadFilter();
    felt.type = 'lowpass';
    felt.frequency.value = 3000;
    felt.Q.value = 0.4;
    damper.connect(wood).connect(felt).connect(o);
    const last = Math.min(ring, hold + fall);
    for (let n = 1; n <= 7; n++) {
      const fn = base * n * Math.sqrt(1 + 0.0003 * n * n);
      if (fn > 5000) break;
      // the hammer strikes an eighth of the way along the string
      const amp =
        (Math.abs(Math.sin((Math.PI * n) / 8)) / Math.pow(n, 1.7) / 0.383) * Math.pow(soft, n - 1);
      const strings = n <= 2 ? [-1.1, 0.2, 1.4] : [0];
      const d = ring / (1 + 0.45 * (n - 1));
      for (const cents of strings) {
        partial(c, damper, when, fn * Math.pow(2, cents / 1200), {
          g: (0.3 * g * amp) / strings.length,
          a,
          d: Math.min(d, last * 2),
          knee: 0.5,
        });
      }
    }
    // the soft thud of felt on string
    hiss(c, damper, when, {
      type: 'lowpass',
      f: 900,
      q: 0.5,
      g: 0.085 * g,
      a: 0.004,
      d: 0.028,
      offset: human.rand(),
    });
  }
  const chord = (
    c: BaseAudioContext,
    o: AudioNode,
    t: number,
    notes: number[],
    spread: number,
    options: Strike,
  ) =>
    notes.forEach((f, i) =>
      note(c, o, t + i * spread, f, {
        ...options,
        g: (options.g ?? 1) * (i === notes.length - 1 ? 1 : 0.8),
      }),
    );

  return { note, chord };
}
