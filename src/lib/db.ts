import { openDB, type IDBPDatabase } from "idb";
import { TRANSLATED_STORES, translateRow } from "./migrate";
import { seedGrooming, seedHairRoutines, seedProducts, seedRoutines } from "./seed";

export const STORES = [
  "products",
  "routines",
  "completions",
  "hairRoutines",
  "hairLogs",
  "skinLogs",
  "photos",
  "photoData",
  "groomingTasks",
  "goals",
  "experiments",
  "plans",
  "changes",
  "kv",
] as const;
export type StoreName = (typeof STORES)[number];

type Row = { id: string };

const DB_NAME = "form-db";
let dbPromise: Promise<IDBPDatabase> | null = null;

async function seedIfNeeded(db: IDBPDatabase) {
  const meta = await db.get("kv", "meta");
  if (meta?.seeded) return;
  const tx = db.transaction(["products", "routines", "groomingTasks", "hairRoutines", "kv"], "readwrite");
  for (const p of seedProducts()) tx.objectStore("products").put(p);
  for (const r of seedRoutines()) tx.objectStore("routines").put(r);
  for (const g of seedGrooming()) tx.objectStore("groomingTasks").put(g);
  for (const h of seedHairRoutines()) tx.objectStore("hairRoutines").put(h);
  tx.objectStore("kv").put({ id: "meta", seeded: true, seededAt: Date.now() });
  await tx.done;
}

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    // Version 2 added experiments, plans and changes. Existing data is untouched.
    // Version 3 moved untouched starter text to Swedish.
    dbPromise = openDB(DB_NAME, 3, {
      // A newer version of FORM opened elsewhere: release the database so it can upgrade.
      blocking(_current, _blocked, event) {
        (event.target as IDBDatabase).close();
        location.reload();
      },
      async upgrade(db, oldVersion, _newVersion, tx) {
        for (const s of STORES) {
          if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: "id" });
        }
        if (oldVersion === 0 || oldVersion >= 3) return;
        for (const s of TRANSLATED_STORES) {
          for (let cursor = await tx.objectStore(s).openCursor(); cursor; cursor = await cursor.continue()) {
            await cursor.update(translateRow(s, cursor.value as Row));
          }
        }
      },
    }).then(async (db) => {
      await seedIfNeeded(db);
      return db;
    });
  }
  return dbPromise;
}

// ---------------------------------------------------------------------------
// In-memory mirror. Components subscribe per store through useSyncExternalStore;
// writes update the mirror synchronously (so the UI responds instantly) and then
// persist to IndexedDB. `photoData` holds full-size images and is never mirrored.
// ---------------------------------------------------------------------------

const cache = new Map<StoreName, Row[]>();
const listeners = new Map<StoreName, Set<() => void>>();

function emit(store: StoreName) {
  listeners.get(store)?.forEach((fn) => fn());
}

async function load(store: StoreName) {
  const db = await getDB();
  cache.set(store, (await db.getAll(store)) as Row[]);
  emit(store);
}

export function subscribe(store: StoreName, fn: () => void): () => void {
  let set = listeners.get(store);
  if (!set) listeners.set(store, (set = new Set()));
  set.add(fn);
  if (!cache.has(store)) void load(store);
  return () => {
    set.delete(fn);
  };
}

export function snapshot<T>(store: StoreName): T[] | undefined {
  return cache.get(store) as T[] | undefined;
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function put<T extends Row>(store: StoreName, value: T): Promise<T> {
  const cur = cache.get(store);
  if (cur) {
    const i = cur.findIndex((x) => x.id === value.id);
    const next = cur.slice();
    if (i >= 0) next[i] = value;
    else next.push(value);
    cache.set(store, next);
    emit(store);
  }
  const db = await getDB();
  await db.put(store, value);
  return value;
}

export async function remove(store: StoreName, id: string): Promise<void> {
  const cur = cache.get(store);
  if (cur) {
    cache.set(store, cur.filter((x) => x.id !== id));
    emit(store);
  }
  const db = await getDB();
  await db.delete(store, id);
}

export async function getOne<T>(store: StoreName, id: string): Promise<T | undefined> {
  const db = await getDB();
  return (await db.get(store, id)) as T | undefined;
}

async function reloadAll() {
  for (const s of STORES) {
    if (cache.has(s)) await load(s);
  }
}

// ---------------------------------------------------------------------------
// Backup, restore, deletion
// ---------------------------------------------------------------------------

export interface Backup {
  app: "FORM";
  version: 1;
  exportedAt: string;
  includesPhotos: boolean;
  stores: Partial<Record<StoreName, Row[]>>;
}

export async function exportAll(includePhotos: boolean): Promise<Backup> {
  const db = await getDB();
  const stores: Backup["stores"] = {};
  for (const s of STORES) {
    if (!includePhotos && (s === "photos" || s === "photoData")) continue;
    const rows = (await db.getAll(s)) as Row[];
    // The PIN belongs to this device, not to the data.
    stores[s] = s === "kv" ? rows.filter((r) => r.id !== "pin") : rows;
  }
  return { app: "FORM", version: 1, exportedAt: new Date().toISOString(), includesPhotos: includePhotos, stores };
}

export function validateBackup(data: unknown): data is Backup {
  if (!data || typeof data !== "object") return false;
  const b = data as Backup;
  if (b.app !== "FORM" || b.version !== 1 || !b.stores || typeof b.stores !== "object") return false;
  for (const [name, rows] of Object.entries(b.stores)) {
    if (!(STORES as readonly string[]).includes(name)) return false;
    if (!Array.isArray(rows)) return false;
    if (rows.some((r) => !r || typeof r !== "object" || typeof (r as Row).id !== "string")) return false;
  }
  return true;
}

/** Replaces everything on this device with the contents of the backup. */
export async function importAll(backup: Backup): Promise<void> {
  const db = await getDB();
  const pin = await db.get("kv", "pin");
  const tx = db.transaction([...STORES], "readwrite");
  for (const s of STORES) {
    const rows = backup.stores[s];
    // A backup made without photos leaves the photos on this device untouched.
    if (!rows && (s === "photos" || s === "photoData")) continue;
    const os = tx.objectStore(s);
    os.clear();
    // A backup made before the app was Swedish still holds the English starter text.
    for (const row of rows ?? []) os.put(translateRow(s, row));
  }
  tx.objectStore("kv").put({ id: "meta", seeded: true, seededAt: Date.now() });
  tx.objectStore("kv").delete("pin");
  if (pin) tx.objectStore("kv").put(pin);
  await tx.done;
  await reloadAll();
}

export async function clearStores(stores: StoreName[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(stores, "readwrite");
  for (const s of stores) tx.objectStore(s).clear();
  await tx.done;
  await reloadAll();
}

/** Deletes everything and leaves the app empty (no starter data). */
export async function deleteEverything(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction([...STORES], "readwrite");
  for (const s of STORES) tx.objectStore(s).clear();
  tx.objectStore("kv").put({ id: "meta", seeded: true, seededAt: Date.now() });
  await tx.done;
  await reloadAll();
}

/** Deletes everything and restores the starter products and routines. */
export async function resetToDefaults(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction([...STORES], "readwrite");
  for (const s of STORES) tx.objectStore(s).clear();
  await tx.done;
  await seedIfNeeded(db);
  await reloadAll();
}

export async function countRows(): Promise<Record<StoreName, number>> {
  const db = await getDB();
  const out = {} as Record<StoreName, number>;
  for (const s of STORES) out[s] = await db.count(s);
  return out;
}
