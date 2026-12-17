// Settings are events too, so they travel with the save file: the latest value of each key wins.

import { appendEvent, listEvents } from './events.ts';

export interface Settings {
  /** Read Aloud text size step, 0 to 3. */
  readSize: number;
}

export const DEFAULTS: Settings = { readSize: 1 };

interface SettingPayload {
  k: keyof Settings;
  v: unknown;
}

export async function readSettings(): Promise<Settings> {
  const settings: Settings = { ...DEFAULTS };
  const changes = (await listEvents())
    .filter((e) => e.t === 'setting.changed')
    .sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
  for (const e of changes) {
    const { k, v } = e.p as SettingPayload;
    if (k in DEFAULTS && typeof v === typeof DEFAULTS[k])
      (settings as unknown as Record<string, unknown>)[k] = v;
  }
  return settings;
}

export function saveSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  return appendEvent('setting.changed', { k, v } satisfies SettingPayload);
}
