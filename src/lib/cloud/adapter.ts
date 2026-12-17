// What MiMynd saves to the cloud and how a cloud copy comes in: the whole event log as one save
// file (src/data/save-format.ts). Merging is a union by event id, so it never loses anything and
// deletions travel as tombstones. Loaded on demand with the cloud code.

import { importText as replaceAll } from '../../data/backup.ts';
import { listEvents, putEvents } from '../../data/events.ts';
import { readProfile, saveName } from '../../data/profile.ts';
import { parseSave, toSaveText } from '../../data/save-format.ts';
import { readSettings } from '../../data/settings.ts';
import { prefsFrom, storePrefs } from '../prefs.ts';
import { CloudError } from './errors.ts';
import type { Account, CloudAdapter } from './types.ts';

/** Page-wide preferences (theme, name, picture) may have come in with the cloud copy. */
async function refreshPrefs() {
  const [settings, profile] = await Promise.all([readSettings(), readProfile()]);
  storePrefs(prefsFrom(settings, profile.name, profile.picture));
}

/** The summary is the number of entries that came in from the cloud. */
export const adapter: CloudAdapter<number> = {
  async exportText() {
    const events = await listEvents();
    return events.length ? toSaveText(events) : null;
  },
  async importText(text, mode) {
    const parsed = parseSave(text);
    if (!parsed.ok) throw new CloudError('unreadable');
    if (mode === 'replace') {
      await replaceAll(text, 'replace');
      await refreshPrefs();
      return { imported: parsed.file.events.length || null, localAhead: false };
    }
    const before = await listEvents();
    const cloudIds = new Set(parsed.file.events.map((e) => e.id));
    const added = await putEvents(parsed.file.events);
    if (added) await refreshPrefs();
    return { imported: added || null, localAhead: before.some((e) => !cloudIds.has(e.id)) };
  },
  /** A browser without a name takes the first name of the account that connected. */
  async connected(account: Account | null) {
    const profile = await readProfile();
    const first = account?.name?.trim().split(/\s+/)[0];
    if (profile.name || !first) return;
    await saveName(first);
    storePrefs({ name: first });
  },
};
