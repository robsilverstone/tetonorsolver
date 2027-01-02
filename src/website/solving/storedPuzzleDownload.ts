import fileAddress from "./downloadedPuzzles.json?url";

/** All the packed puzzles of each difficulty, joined together, by the name of the difficulty. */
export type StoredPuzzles = Record<string, string>;

const CACHE_NAME = "stored-puzzles";

let storedPuzzles: StoredPuzzles | null = null;

/** Returns null if they have never been downloaded to this device. */
export async function openStoredPuzzles(): Promise<StoredPuzzles | null> {
  try {
    storedPuzzles ??= await readSavedCopy();
  } catch {
    // Some browsers can be set to block this. The puzzles are downloaded on each visit instead.
  }
  return storedPuzzles;
}

/** Without a connection this does nothing, and it is tried again after the next puzzle. */
export async function downloadStoredPuzzles(): Promise<void> {
  const puzzlesOnDevice = await openStoredPuzzles();
  if (puzzlesOnDevice !== null) {
    return;
  }
  try {
    const response = await fetch(fileAddress);
    if (response.ok) {
      const copy = response.clone();
      storedPuzzles = await response.json();
      await saveCopy(copy);
    }
  } catch {
    // Either there is no connection, or the browser does not allow a copy to be saved.
  }
}

async function readSavedCopy(): Promise<StoredPuzzles | null> {
  const cache = await caches.open(CACHE_NAME);
  const copy = await cache.match(fileAddress);
  return copy ? copy.json() : null;
}

/** The file has a different name each time its puzzles change, so any other copy is an old one. */
async function saveCopy(copy: Response): Promise<void> {
  if (!import.meta.env.PROD) {
    // While developing, the name stays the same, so a saved copy would hide any changes.
    return;
  }
  await caches.delete(CACHE_NAME);
  const cache = await caches.open(CACHE_NAME);
  await cache.put(fileAddress, copy);
}
