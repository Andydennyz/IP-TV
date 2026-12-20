import { isD1CatalogChannel } from "./channel-catalog.ts";
import type { D1CatalogChannel } from "./types.ts";

const DATABASE_NAME = "streamtv-channel-catalog";
const STORE_NAME = "catalogs";
const CACHE_KEY = "active";
const CACHE_VERSION = 1;

type CatalogRecord = {
  version: number;
  channels: unknown;
};

let databasePromise: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  if (!("indexedDB" in window)) {
    return Promise.reject(new Error("IndexedDB is unavailable."));
  }
  if (databasePromise) return databasePromise;

  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close();
        databasePromise = undefined;
      };
      resolve(request.result);
    };
    request.onerror = () =>
      reject(request.error ?? new Error("Could not open the channel cache."));
  });

  databasePromise = opening;
  void opening.catch(() => {
    if (databasePromise === opening) databasePromise = undefined;
  });
  return opening;
}

export async function readCachedCatalog(): Promise<D1CatalogChannel[] | null> {
  const database = await openDatabase();
  const record = await new Promise<CatalogRecord | undefined>(
    (resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(CACHE_KEY);
      request.onsuccess = () =>
        resolve(request.result as CatalogRecord | undefined);
      request.onerror = () =>
        reject(request.error ?? new Error("Could not read the channel cache."));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Channel cache read aborted."));
    },
  );

  if (
    !record ||
    record.version !== CACHE_VERSION ||
    !Array.isArray(record.channels) ||
    record.channels.length === 0 ||
    !record.channels.every(isD1CatalogChannel)
  ) {
    return null;
  }
  return record.channels;
}

export async function writeCachedCatalog(
  channels: D1CatalogChannel[],
): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction
      .objectStore(STORE_NAME)
      .put(
        { version: CACHE_VERSION, channels } satisfies CatalogRecord,
        CACHE_KEY,
      );
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(
        transaction.error ?? new Error("Could not save the channel cache."),
      );
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Channel cache write aborted."));
  });
}
