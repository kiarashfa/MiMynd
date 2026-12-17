// The app's one IndexedDB database. Every name carries the mimynd- prefix because several apps
// share this origin.
//
// Upgrades only add stores and indexes; they never drop or rewrite records. IndexedDB runs all
// steps of an upgrade in one transaction, so a failing step aborts it and leaves the database as
// it was. Changes to the shape of an event's payload are handled when reading (each event carries
// its payload version), never by rewriting stored events.

export const DB_NAME = 'mimynd-data';

type Step = (db: IDBDatabase, tx: IDBTransaction) => void;

/** steps[i] upgrades version i to i + 1. Append new steps; never change an old one. */
const steps: Step[] = [
  (db) => {
    const events = db.createObjectStore('events', { keyPath: 'id' });
    events.createIndex('ts', 'ts');
    db.createObjectStore('meta');
  },
];

export const DB_VERSION = steps.length;

export type StoreName = 'events' | 'meta';

let opening: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const tx = req.transaction;
      if (!tx) return;
      for (let v = e.oldVersion; v < DB_VERSION; v++) steps[v]!(req.result, tx);
    };
    req.onsuccess = () => {
      const db = req.result;
      // A newer version opened in another tab: close so its upgrade can run.
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      opening = null;
      reject(req.error);
    };
    req.onblocked = () => {
      opening = null;
      reject(new Error('The database is in use by an older version of the app in another tab.'));
    };
  });
  return opening;
}

export function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Runs `work` in one transaction and resolves with its result once the transaction commits. */
export async function transact<T>(
  stores: StoreName | StoreName[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => Promise<T>,
): Promise<T> {
  const db = await openDb();
  const tx = db.transaction(stores, mode);
  const committed = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
    tx.onerror = () => reject(tx.error);
  });
  const result = await work(tx);
  await committed;
  return result;
}

/** Closes the connection (used before deleting the database and in tests). */
export async function closeDb(): Promise<void> {
  if (!opening) return;
  const db = await opening.catch(() => null);
  db?.close();
  opening = null;
}
