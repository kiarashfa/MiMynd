// Plays the chosen theme. Sound is on unless the visitor turns it off; the audio context is made
// only after a tap or key press, as browsers require.

import { onAppend } from '../../data/events.ts';
import { readSettings, saveSetting } from '../../data/settings.ts';
import { buildTheme, makeOutput } from './engine.ts';
import type { Cues, Moment } from './moments.ts';
import { loadTheme, type ThemeId } from './themes/index.ts';

let on = true;
let chosen: ThemeId = 'soft-wood';
let context: AudioContext | undefined;
let output: GainNode | undefined;
const built = new Map<ThemeId, Promise<Cues>>();
const ready = new Map<ThemeId, Cues>();
const watchers = new Set<(on: boolean) => void>();

function cuesFor(id: ThemeId): Promise<Cues> {
  let cues = built.get(id);
  if (!cues) {
    cues = loadTheme(id).then((theme) => {
      const made = buildTheme(theme);
      ready.set(id, made);
      return made;
    });
    built.set(id, cues);
  }
  return cues;
}

function apply(next: { sound?: 'on' | 'off'; theme?: ThemeId }) {
  if (next.theme) chosen = next.theme;
  if (next.sound) on = next.sound === 'on';
  if (on) void cuesFor(chosen).catch(() => built.delete(chosen));
  for (const watch of watchers) watch(on);
}

/** The audio context, running. Call it from a tap or key press the first time. */
function wake(): AudioContext | undefined {
  if (typeof AudioContext === 'undefined') return undefined;
  context ??= new AudioContext();
  if (context.state !== 'running') void context.resume().catch(() => {});
  return context;
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    if (on) wake();
  };
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true });
  void readSettings()
    .then((s) => apply({ sound: s.sound, theme: s.soundTheme }))
    .catch(() => {});
  // A change in the settings or the mute button takes effect at once.
  onAppend((event) => {
    if (event.t !== 'setting.changed') return;
    const { k, v } = event.p as { k: string; v: unknown };
    if (k === 'sound') apply({ sound: v as 'on' | 'off' });
    if (k === 'soundTheme') apply({ theme: v as ThemeId });
  });
}

function sound(cues: Cues, moment: Moment) {
  const ctx = wake();
  if (!ctx) return;
  output ??= makeOutput(ctx);
  cues[moment](ctx, output, ctx.currentTime + 0.01);
}

/** A sound of the chosen theme, unless sound is off. */
export function play(moment: Moment) {
  if (!on) return;
  window.dispatchEvent(new CustomEvent('mimynd:sound', { detail: moment }));
  const cues = ready.get(chosen);
  // A theme still loading stays quiet for this one, rather than playing late.
  if (cues) sound(cues, moment);
  else void cuesFor(chosen).catch(() => built.delete(chosen));
}

/** A sound of one theme, for choosing it in the settings (heard even while sound is off). */
export async function preview(id: ThemeId, moment: Moment) {
  wake();
  const cues = await cuesFor(id);
  window.dispatchEvent(new CustomEvent('mimynd:sound', { detail: `${id}:${moment}` }));
  sound(cues, moment);
}

/** Calls `watch` with whether sound is on, now and after each change. Returns a stop. */
export function watchSound(watch: (on: boolean) => void): () => void {
  watchers.add(watch);
  watch(on);
  return () => watchers.delete(watch);
}

export const setSound = (value: boolean) => saveSetting('sound', value ? 'on' : 'off');
