// The moments that make a sound. Every theme provides all of them.

export const MOMENTS = [
  'tap', // a digit on a keypad
  'board', // a tile, block or ring
  'right',
  'wrong',
  'tick', // countdown
  'go',
  'part', // study time over, or on to the next part
  'done', // round finished
  'best', // a new personal best
  'plan', // the whole day's plan done
] as const;

export type Moment = (typeof MOMENTS)[number];

/** Plays one sound into `out`, starting at `when` (context time). */
export type Cue = (ctx: BaseAudioContext, out: AudioNode, when: number) => void;

export type Cues = Record<Moment, Cue>;
