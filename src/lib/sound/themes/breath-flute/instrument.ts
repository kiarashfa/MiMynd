// A wooden flute close to the ear: a breathed note, and a key closing with a puff in the tube.

import { envelope, hiss, noiseBuffer, partial, type Human } from '../../engine.ts';

export function instrument(human: Human) {
  // notes: [[frequency, seconds], ...] played in one breath, sliding quickly between them.
  function blow(
    c: BaseAudioContext,
    o: AudioNode,
    t: number,
    notes: [number, number][],
    g = 1,
    x: { a?: number; r?: number; sustain?: number } = {},
  ) {
    const a = x.a ?? 0.055;
    const r = x.r ?? 0.3;
    const total = notes.reduce((sum, n) => sum + n[1], 0);
    const hold = Math.max(0.01, total - a);
    const shape = { a, hold, sustain: x.sustain ?? 0.8, d: r };
    const tune = (param: AudioParam, mult: number) => {
      let at = t;
      notes.forEach(([f, dur], i) => {
        if (i === 0) param.setValueAtTime(f * mult, at);
        else {
          param.setValueAtTime((notes[i - 1]?.[0] ?? f) * mult, at - 0.02);
          param.exponentialRampToValueAtTime(f * mult, at + 0.02);
        }
        at += dur;
      });
    };
    // a slow, shallow vibrato that only arrives on longer notes
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 4.6 + human.rand() * 0.5;
    depth.gain.value = 0;
    depth.gain.setValueAtTime(0, t + 0.2);
    depth.gain.linearRampToValueAtTime(total > 0.4 ? 8 : 0, t + 0.2 + total * 0.6);
    lfo.connect(depth);
    const cents = human.cents(4);
    [1, 2, 3].forEach((n, i) => {
      const osc = c.createOscillator();
      const { env, end } = envelope(c, t, {
        ...shape,
        g: 0.3 * g * ([1, 0.14, 0.06][i] as number),
      });
      tune(osc.frequency, n * cents);
      depth.connect(osc.detune);
      osc.connect(env).connect(o);
      osc.start(t);
      osc.stop(end + 0.02);
    });
    const f0 = notes[0]?.[0] ?? 440;
    // air that has the pitch of the note, and a little that does not
    const air = c.createBufferSource();
    air.buffer = noiseBuffer(c);
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 14;
    tune(band.frequency, 1);
    const { env, end } = envelope(c, t, { ...shape, g: 0.5 * g });
    air.connect(band).connect(env).connect(o);
    air.start(t, human.rand());
    air.stop(end + 0.02);
    hiss(c, o, t, { ...shape, f: 3200, q: 0.7, g: 0.018 * g, offset: human.rand() });
    hiss(c, o, t, { f: f0 * 2.2, q: 2, g: 0.09 * g, a: 0.012, d: 0.06, offset: human.rand() });
    lfo.start(t);
    lfo.stop(end + 0.02);
  }
  // A key pad closing, with a little puff in the tube.
  function key(c: BaseAudioContext, o: AudioNode, t: number, f: number, d: number, g = 1) {
    hiss(c, o, t, { f, q: 7, g: 0.9 * g, a: 0.004, d, offset: human.rand() * 2 });
    partial(c, o, t, f, { g: 0.13 * g, a: 0.005, d });
    hiss(c, o, t, { f: 2600, q: 1.5, g: 0.06 * g, a: 0.001, d: 0.008, offset: human.rand() * 2 });
  }

  return { blow, key };
}
