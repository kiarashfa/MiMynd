// Strings plucked with the flesh of the finger: the string starts as a rounded shape, and the upper
// harmonics are kept low.

import { cached, prng, type Human } from '../../engine.ts';

// Karplus-Strong: one period circulates in a delay line and slowly loses energy.
function stringBuffer(
  ctx: BaseAudioContext,
  f: number,
  t60: number,
  pos: number,
  seed: number,
): AudioBuffer {
  const key = ['flesh', f.toFixed(1), t60, pos, seed].join('|');
  return cached(ctx, key, () => {
    const sr = ctx.sampleRate;
    const period = sr / f - 0.5;
    const n = Math.floor(period - 0.1);
    const frac = period - n;
    const c = (1 - frac) / (1 + frac);
    const length = Math.round(sr * Math.min(t60 + 0.05, 3));
    const buffer = ctx.createBuffer(1, length, sr);
    const out = buffer.getChannelData(0);
    const rand = prng(2000 + seed * 17);
    let line = new Float32Array(n);
    const at = Math.max(2, Math.round(n * pos));
    let low = 0;
    for (let i = 0; i < n; i++) {
      low += (rand() * 2 - 1 - low) * 0.3;
      line[i] = (i < at ? i / at : (n - i) / (n - at)) + low * 0.45;
    }
    // round off the point where the finger held the string
    for (let pass = 0; pass < Math.round(n / 40); pass++) {
      const next = new Float32Array(n);
      for (let i = 0; i < n; i++)
        next[i] = 0.25 * line[(i + n - 1) % n]! + 0.5 * line[i]! + 0.25 * line[(i + 1) % n]!;
      line = next;
    }
    let mean = 0;
    for (let i = 0; i < n; i++) mean += line[i]! / n;
    for (let i = 0; i < n; i++) line[i] -= mean;
    const loss = Math.pow(10, -3 / (t60 * f));
    let prev = line[n - 1]!;
    let apIn = 0;
    let apOut = 0;
    let peak = 0;
    for (let i = 0, k = 0; i < length; i++, k = (k + 1) % n) {
      const x = line[k]!;
      out[i] = x;
      const avg = loss * 0.5 * (x + prev);
      prev = x;
      apOut = c * avg + apIn - c * apOut;
      apIn = avg;
      line[k] = apOut;
      peak = Math.max(peak, Math.abs(x));
    }
    const fall = Math.round(sr * 0.04);
    for (let i = 0; i < length; i++)
      out[i] = out[i]! * (1 / peak) * Math.min(1, (length - 1 - i) / fall);
    return buffer;
  });
}

export interface Touch {
  g?: number;
  /** Where along the string it is plucked, 0 to 1. */
  pos?: number;
  seed?: number;
  a?: number;
  /** Low-pass frequency, Hz. */
  tone?: number;
}

export function instrument(human: Human) {
  function pluck(
    c: BaseAudioContext,
    o: AudioNode,
    t: number,
    f: number,
    t60: number,
    { g = 1, pos = 0.3, seed = 1, a = 0.009, tone = 2500 }: Touch = {},
  ) {
    const when = t + human.late();
    const src = c.createBufferSource();
    src.buffer = stringBuffer(c, f, t60, pos, seed);
    const level = c.createGain();
    level.gain.value = 0;
    level.gain.setValueAtTime(0, when);
    level.gain.linearRampToValueAtTime(0.4 * g, when + a);
    const body = c.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 380;
    body.gain.value = 3;
    body.Q.value = 1;
    const soft = c.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = tone;
    soft.Q.value = 0.3;
    const floor = c.createBiquadFilter();
    floor.type = 'highpass';
    floor.frequency.value = 210;
    floor.Q.value = 0.5;
    src.connect(floor).connect(body).connect(soft).connect(level).connect(o);
    src.start(when);
  }
  const roll = (
    c: BaseAudioContext,
    o: AudioNode,
    t: number,
    notes: number[],
    gap: number,
    t60: number,
    options: Touch = {},
  ) => notes.forEach((f, i) => pluck(c, o, t + i * gap, f, t60, { ...options, seed: i + 1 }));

  return { pluck, roll };
}
