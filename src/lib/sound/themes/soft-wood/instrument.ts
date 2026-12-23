// Marimba and wood blocks: a wooden bar and the knock of the mallet.

import { noiseBuffer } from '../../engine.ts';

// One oscillator with its own envelope. Starts at zero gain and ends at zero gain.
// f: Hz, g: peak, a: attack s, d: decay s.
function tone(
  ctx: BaseAudioContext,
  dest: AudioNode,
  when: number,
  o: { f: number; g: number; d: number; a?: number },
) {
  const a = o.a ?? 0.004;
  const end = when + a + o.d;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.frequency.setValueAtTime(o.f, when);
  env.gain.value = 0;
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(o.g, when + a);
  env.gain.exponentialRampToValueAtTime(o.g * 0.002, end);
  env.gain.linearRampToValueAtTime(0, end + 0.008);
  osc.connect(env).connect(dest);
  osc.start(when);
  osc.stop(end + 0.02);
}

// A tiny filtered noise burst: the "knock" of a mallet or fingertip.
function knock(
  ctx: BaseAudioContext,
  dest: AudioNode,
  when: number,
  o: { f: number; g: number; d: number; q?: number },
) {
  const a = 0.002;
  const end = when + a + o.d;
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  src.buffer = noiseBuffer(ctx);
  filter.type = 'bandpass';
  filter.frequency.value = o.f;
  filter.Q.value = o.q ?? 1.2;
  env.gain.value = 0;
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(o.g, when + a);
  env.gain.exponentialRampToValueAtTime(o.g * 0.002, end);
  env.gain.linearRampToValueAtTime(0, end + 0.004);
  src.connect(filter).connect(env).connect(dest);
  src.start(when);
  src.stop(end + 0.01);
}

// Wooden bar: a strong fundamental and fast dying upper partials.
function wood(
  ctx: BaseAudioContext,
  dest: AudioNode,
  when: number,
  f: number,
  d: number,
  g = 1,
  a = 0.003,
  bright = 1,
) {
  tone(ctx, dest, when, { f, d, g: 0.6 * g, a });
  tone(ctx, dest, when, { f: f * 3.93, d: d * 0.32, g: 0.13 * g * bright, a });
  if (f * 9.2 < 9000) tone(ctx, dest, when, { f: f * 9.2, d: d * 0.14, g: 0.035 * g * bright, a });
  knock(ctx, dest, when, { f: Math.min(f * 2.4, 3200), d: 0.014, g: 0.16 * g * bright });
}

export const instrument = () => ({ wood });
