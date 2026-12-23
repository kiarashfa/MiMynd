// What every theme is built from: envelopes, partials, filtered noise, a generated room and a safe
// output. Sounds are made in code with Web Audio; there are no audio files.

import { MOMENTS, type Cues, type Moment } from './moments.ts';

/** A small seeded generator, so the looseness of a "hand" is the same on every device. */
export function prng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const caches = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
/** One buffer per context and key. */
export function cached(ctx: BaseAudioContext, key: string, make: () => AudioBuffer): AudioBuffer {
  let map = caches.get(ctx);
  if (!map) caches.set(ctx, (map = new Map()));
  let buffer = map.get(key);
  if (!buffer) map.set(key, (buffer = make()));
  return buffer;
}

/** Three seconds of white noise. */
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  return cached(ctx, 'noise', () => {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const rand = prng(12345);
    for (let i = 0; i < data.length; i++) data[i] = rand() * 2 - 1;
    return buffer;
  });
}

// A generated room: decaying, softened noise, different on the left and right.
function roomImpulse(ctx: BaseAudioContext, seconds: number, soften: number): AudioBuffer {
  return cached(ctx, `room-${seconds}`, () => {
    const sr = ctx.sampleRate;
    const length = Math.round(sr * seconds);
    const pre = Math.round(sr * 0.012);
    const buffer = ctx.createBuffer(2, length, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      const rand = prng(4001 + ch * 97);
      let low = 0;
      let slow = 0;
      let energy = 0;
      for (let i = pre; i < length; i++) {
        const p = (i - pre) / (length - pre);
        low += (rand() * 2 - 1 - low) * soften;
        slow += (low - slow) * 0.03; // takes out the rumble
        const fade = Math.min(1, (i - pre) / (sr * 0.004));
        data[i] = (low - slow) * Math.pow(10, -3 * p) * (1 - p) * fade;
        energy += (data[i] as number) ** 2;
      }
      const scale = 1 / Math.sqrt(energy);
      for (let i = 0; i < length; i++) data[i] = (data[i] as number) * scale;
    }
    return buffer;
  });
}

// One reverb per destination, shared by all sounds that play into it.
const rooms = new WeakMap<AudioNode, Map<number, ConvolverNode>>();
function roomFor(
  ctx: BaseAudioContext,
  destination: AudioNode,
  seconds: number,
  soften: number,
): ConvolverNode {
  let map = rooms.get(destination);
  if (!map) rooms.set(destination, (map = new Map()));
  let convolver = map.get(seconds);
  if (!convolver) {
    convolver = ctx.createConvolver();
    convolver.normalize = false;
    convolver.buffer = roomImpulse(ctx, seconds, soften);
    convolver.connect(destination);
    map.set(seconds, convolver);
  }
  return convolver;
}

export interface Shape {
  /** Peak gain. */
  g: number;
  /** Attack, seconds. */
  a?: number;
  /** Decay, seconds. */
  d: number;
  /** A fast first decay to this share of the peak, then a longer ring. */
  knee?: number;
  hold?: number;
  sustain?: number;
}

/** Gain that starts at zero, rises, optionally holds, falls away and ends at zero. */
export function envelope(ctx: BaseAudioContext, when: number, o: Shape) {
  const env = ctx.createGain();
  const a = o.a ?? 0.004;
  env.gain.value = 0;
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(o.g, when + a);
  let t = when + a;
  if (o.knee) {
    t = when + a + o.d * 0.14;
    env.gain.exponentialRampToValueAtTime(o.g * o.knee, t);
  }
  if (o.hold) {
    t = when + a + o.hold;
    env.gain.linearRampToValueAtTime(o.g * (o.sustain ?? 0.85), t);
  }
  const end = o.hold ? t + o.d : when + a + o.d;
  env.gain.exponentialRampToValueAtTime(o.g * 0.002, end);
  env.gain.linearRampToValueAtTime(0, end + 0.01);
  return { env, end: end + 0.01 };
}

/** One sine partial. */
export function partial(
  ctx: BaseAudioContext,
  out: AudioNode,
  when: number,
  f: number,
  shape: Shape,
) {
  const osc = ctx.createOscillator();
  const { env, end } = envelope(ctx, when, shape);
  osc.frequency.setValueAtTime(f, when);
  osc.connect(env).connect(out);
  osc.start(when);
  osc.stop(end + 0.02);
}

export interface Hiss extends Shape {
  /** Filter frequency, Hz. */
  f: number;
  type?: BiquadFilterType;
  q?: number;
  /** Where in the noise to start, seconds. */
  offset?: number;
}

/** Filtered noise: air, felt, a fingertip. */
export function hiss(ctx: BaseAudioContext, out: AudioNode, when: number, o: Hiss) {
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const { env, end } = envelope(ctx, when, o);
  src.buffer = noiseBuffer(ctx);
  filter.type = o.type ?? 'bandpass';
  filter.Q.value = o.q ?? 1;
  filter.frequency.setValueAtTime(o.f, when);
  src.connect(filter).connect(env).connect(out);
  src.start(when, o.offset ?? 0);
  src.stop(end + 0.02);
}

/** A few cents and a few milliseconds of looseness, like a hand. */
export interface Human {
  cents: (spread: number) => number;
  late: () => number;
  next: () => number;
  rand: () => number;
}

export interface ThemeDefinition {
  /** A generated room and how much of each moment goes into it. */
  room?: {
    seconds: number;
    soften: number;
    wet: Partial<Record<Moment, number>> & { other: number };
  };
  /** A measured level per moment, so all themes are equally loud. */
  trims: Record<Moment, number>;
  cues: (human: Human) => Cues;
}

/** Applies a theme's levels and room to its cues. */
export function buildTheme({ room, trims, cues }: ThemeDefinition): Cues {
  let count = 0;
  const rand = prng(31);
  const raw = cues({
    cents: (spread) => Math.pow(2, ((rand() * 2 - 1) * spread) / 1200),
    late: () => rand() * 0.006,
    next: () => count++,
    rand,
  });
  return Object.fromEntries(
    MOMENTS.map((moment) => [
      moment,
      (ctx: BaseAudioContext, destination: AudioNode, when: number) => {
        const mix = ctx.createGain();
        mix.gain.value = trims[moment];
        mix.connect(destination);
        const wet = room ? (room.wet[moment] ?? room.wet.other) : 0;
        if (room && wet) {
          const send = ctx.createGain();
          send.gain.value = wet;
          mix.connect(send).connect(roomFor(ctx, destination, room.seconds, room.soften));
        }
        raw[moment](ctx, mix, when);
      },
    ]),
  ) as Cues;
}

/** A safety curve on the way out: straight below 0.8, rounded off so it can never pass 0.97. */
export function makeOutput(ctx: BaseAudioContext): GainNode {
  const input = ctx.createGain();
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 1024 - 1;
    const m = Math.abs(x);
    curve[i] = Math.sign(x) * (m <= 0.8 ? m : 0.8 + 0.17 * Math.tanh((m - 0.8) / 0.17));
  }
  shaper.curve = curve;
  input.connect(shaper).connect(ctx.destination);
  return input;
}
