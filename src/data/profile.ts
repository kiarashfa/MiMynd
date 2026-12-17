// The local profile: a display name and a picture, as events so they travel with the save file.
// A picture is one of the illustrated marks, a monogram, or a photo cut to a 256 px circle. Only
// the newest photo is kept: earlier ones are removed for good (see removeEvents).

import { appendEvent, listEvents, removeEvents, type LogEvent } from './events.ts';

export const MARKS = ['sprout', 'sun', 'moon', 'wave', 'leaf', 'star', 'hill', 'drop'] as const;
export type MarkId = (typeof MARKS)[number];
export const MONO_COLORS = ['accent', 'memory', 'ink', 'soft'] as const;
export type MonoColor = (typeof MONO_COLORS)[number];

export const PICTURE_SIZE = 256;
/** A 256 px WebP is a few KB as a data URL; anything far past that is not ours. */
export const PICTURE_MAX = 200_000;
export const MAX_NAME = 40;

export type Picture =
  | { kind: 'mark'; id: MarkId }
  | { kind: 'mono'; letters: string; color: MonoColor }
  | { kind: 'photo'; data: string };

export const DEFAULT_PICTURE: Picture = { kind: 'mark', id: 'sprout' };

export interface Profile {
  name: string;
  picture: Picture;
  /** Day of the first event on record, when there is one. */
  since?: string;
}

interface ProfilePayload {
  name?: string;
  picture?: Picture;
  /** Older payloads named a mark here. */
  avatar?: string;
}

export function validPicture(p: unknown): p is Picture {
  if (!p || typeof p !== 'object') return false;
  const x = p as Record<string, unknown>;
  if (x['kind'] === 'mark') return MARKS.includes(x['id'] as MarkId);
  if (x['kind'] === 'mono') {
    const letters = x['letters'];
    return (
      typeof letters === 'string' &&
      letters.trim().length > 0 &&
      letters.length <= 2 &&
      MONO_COLORS.includes(x['color'] as MonoColor)
    );
  }
  if (x['kind'] === 'photo') {
    const data = x['data'];
    return (
      typeof data === 'string' &&
      data.length <= PICTURE_MAX &&
      /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(data)
    );
  }
  return false;
}

/** Two letters from a name ("Sara Moradi" gives "SM", "Sara" gives "SA"). */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const first = words[0] as string;
  const letters = words.length > 1 ? first[0]! + (words.at(-1) as string)[0]! : first.slice(0, 2);
  return letters.toUpperCase();
}

export function profileFrom(events: readonly LogEvent[]): Profile {
  const profile: Profile = { name: '', picture: DEFAULT_PICTURE, since: events[0]?.day };
  for (const e of events) {
    if (e.t !== 'profile.updated') continue;
    const p = e.p as ProfilePayload;
    if (typeof p.name === 'string') profile.name = p.name.slice(0, MAX_NAME);
    if (validPicture(p.picture)) profile.picture = p.picture;
    else if (MARKS.includes(p.avatar as MarkId))
      profile.picture = { kind: 'mark', id: p.avatar as MarkId };
  }
  return profile;
}

export async function readProfile(): Promise<Profile> {
  return profileFrom(await listEvents());
}

export function saveName(name: string) {
  return appendEvent('profile.updated', {
    name: name.trim().slice(0, MAX_NAME),
  } satisfies ProfilePayload);
}

/** Stores a new picture and removes every earlier photo, so old photos never pile up. */
export async function savePicture(picture: Picture): Promise<void> {
  if (!validPicture(picture)) throw new Error('Not a valid picture');
  const earlier = (await listEvents())
    .filter((e) => e.t === 'profile.updated' && (e.p as ProfilePayload).picture?.kind === 'photo')
    .map((e) => e.id);
  await appendEvent('profile.updated', { picture } satisfies ProfilePayload);
  await removeEvents(earlier);
}
