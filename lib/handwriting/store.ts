// The user's handwriting and font, kept in this browser only.

import type { SheetLetters } from "./scan";

export type UploadedFont = { name: string; data: ArrayBuffer };
export type Saved = { sheets?: SheetLetters[]; font?: UploadedFont };

const DATABASE = "morphly-handwriting";
const STORE = "saved";

let version = 0;
const listeners = new Set<() => void>();

/** For useSyncExternalStore: changes whenever something is saved or removed. */
export const savedVersion = () => version;
export function onSavedChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export async function loadSaved(): Promise<Saved> {
  try {
    const [sheets, font] = await Promise.all([
      run<SheetLetters[] | undefined>("readonly", (store) => store.get("sheets")),
      run<UploadedFont | undefined>("readonly", (store) => store.get("font")),
    ]);
    return { sheets, font };
  } catch {
    // Storage can be blocked; then there is simply nothing saved.
    return {};
  }
}

export async function save<K extends keyof Saved>(key: K, value: Saved[K] | undefined): Promise<void> {
  await run("readwrite", (store) => (value ? store.put(value, key) : store.delete(key)));
  version++;
  listeners.forEach((listener) => listener());
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result as T);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}
