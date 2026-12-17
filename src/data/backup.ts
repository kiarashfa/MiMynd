// Export and import of the save file, and when this device last saved a copy.

import { closeDb, DB_NAME, done, transact } from './db.ts';
import { listEvents, putEvents } from './events.ts';
import { mergeEvents, parseSave, toSaveText, type ParseResult } from './save-format.ts';

const LAST_BACKUP = 'mimynd:backup';

export async function exportText(): Promise<string> {
  return toSaveText(await listEvents());
}

/** Downloads the save file and remembers when. */
export async function downloadBackup(day: string): Promise<void> {
  const blob = new Blob([await exportText()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mimynd-save-${day}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  markBackedUp();
}

export function markBackedUp(at = Date.now()) {
  try {
    localStorage.setItem(LAST_BACKUP, String(at));
  } catch {
    // Not remembered; the copy itself is fine.
  }
}

export function lastBackup(): number | undefined {
  try {
    const v = Number(localStorage.getItem(LAST_BACKUP));
    return v > 0 ? v : undefined;
  } catch {
    return undefined;
  }
}

export type ImportResult =
  | { ok: true; added: number; total: number }
  | { ok: false; reason: Exclude<ParseResult, { ok: true }>['reason'] };

/**
 * Brings a save file in. `merge` adds what is missing; `replace` makes this device hold exactly
 * the file. The file is checked completely first, and a replace runs in one transaction, so a
 * failure leaves the stored data as it was.
 */
export async function importText(text: string, mode: 'merge' | 'replace'): Promise<ImportResult> {
  const parsed = parseSave(text);
  if (!parsed.ok) return parsed;
  const events = parsed.file.events;
  if (mode === 'merge') {
    const added = await putEvents(events);
    return { ok: true, added, total: events.length };
  }
  const kept = mergeEvents(events, []);
  await transact('events', 'readwrite', async (tx) => {
    const store = tx.objectStore('events');
    await done(store.clear());
    for (const e of kept) await done(store.put(e));
  });
  return { ok: true, added: kept.length, total: kept.length };
}

/** Removes every trace of MiMynd data from this browser: the database and its own storage keys. */
export async function deleteAllData(): Promise<void> {
  await closeDb();
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith('mimynd:')) localStorage.removeItem(key);
  } catch {
    // Nothing more to clear.
  }
}
