// Asks the browser to keep this site's data under storage pressure. Browsers may still say no;
// backups and cloud save cover that case.

export async function requestPersistence(): Promise<boolean> {
  const storage = globalThis.navigator?.storage;
  if (!storage?.persist) return false;
  if (await storage.persisted()) return true;
  return storage.persist();
}
