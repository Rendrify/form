import { openDB, type IDBPDatabase, type IDBPTransaction } from "idb";
import { PRESETS, seedTasks } from "./seed";
import { DEFAULT_SELFTAN, DEFAULT_SETTINGS } from "./types";
import { upgradeRows, type Rows } from "./upgrade";

/** Stores in use. */
export const STORES = ["products", "tasks", "presets", "events", "tanLogs", "hairLogs", "skinLogs", "photos", "photoData", "kv"] as const;
/** Stores from earlier versions. Kept, exported and restored, but no longer shown. */
export const LEGACY_STORES = ["routines", "completions", "hairRoutines", "groomingTasks", "goals", "experiments", "plans", "changes"] as const;
export const ALL_STORES = [...STORES, ...LEGACY_STORES] as const;

export type StoreName = (typeof ALL_STORES)[number];
type Row = { id: string };

export const DB_NAME = "form-db";
/**
 * 1  first release
 * 2  intelligence stores
 * 3  starter text in Swedish
 * 4  three routines, three categories, tasks, events, Self Tan
 */
export const DB_VERSION = 4;

let dbPromise: Promise<IDBPDatabase> | null = null;

type UpgradeTx = IDBPTransaction<unknown, StoreName[], "versionchange">;

async function readAll(tx: UpgradeTx, names: readonly string[]): Promise<Rows> {
  const out: Rows = {};
  for (const n of names) {
    if (tx.objectStoreNames.contains(n as StoreName)) out[n] = (await tx.objectStore(n as StoreName).getAll()) as Rows[string];
  }
  return out;
}

async function writeRows(tx: UpgradeTx, rows: Rows) {
  for (const [name, list] of Object.entries(rows)) {
    const os = tx.objectStore(name as StoreName);
    await os.clear();
    for (const r of list ?? []) await os.put(r);
  }
}

export function freshRows(): Rows {
  return {
    tasks: seedTasks() as Rows[string],
    presets: PRESETS as Rows[string],
    kv: [
      { id: "settings", ...DEFAULT_SETTINGS },
      { id: "selftan", ...DEFAULT_SELFTAN },
    ] as Rows[string],
  };
}

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      // A newer FORM opened in another tab: let go so it can upgrade.
      blocking(_c, _b, event) {
        (event.target as IDBDatabase).close();
        location.reload();
      },
      async upgrade(db, oldVersion, _newVersion, tx) {
        for (const s of ALL_STORES) {
          if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: "id" });
        }
        const t = tx as unknown as UpgradeTx;
        if (oldVersion === 0) {
          await writeRows(t, freshRows());
        } else if (oldVersion < 4) {
          // Everything is read and converted inside the upgrade transaction, so
          // the move either happens completely or not at all.
          const old = await readAll(t, ["products", "routines", "completions", "groomingTasks", "hairLogs", "skinLogs", "photos", "kv"]);
          await writeRows(t, upgradeRows(old));
        }
      },
    });
  }
  return dbPromise;
}

// ---------------------------------------------------------------------------
// In-memory mirror. Components subscribe per store; writes update the mirror
// at once (so taps feel instant) and then persist. photoData is never mirrored.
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

export async function putMany<T extends Row>(store: StoreName, values: T[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(store, "readwrite");
  for (const v of values) tx.store.put(v);
  await tx.done;
  await load(store);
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

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await getDB();
  return (await db.getAll(store)) as T[];
}

async function reloadAll() {
  for (const s of ALL_STORES) if (cache.has(s)) await load(s);
}

/** Replaces whole stores in one transaction. Stores not named are left alone. */
export async function replaceStores(rows: Rows): Promise<void> {
  const db = await getDB();
  const names = Object.keys(rows).filter((n) => (ALL_STORES as readonly string[]).includes(n)) as StoreName[];
  if (!names.length) return;
  const tx = db.transaction(names, "readwrite");
  for (const n of names) {
    const os = tx.objectStore(n);
    os.clear();
    for (const r of rows[n] ?? []) os.put(r);
  }
  await tx.done;
  await reloadAll();
}

export async function dumpStores(names: readonly StoreName[]): Promise<Rows> {
  const db = await getDB();
  const out: Rows = {};
  for (const n of names) out[n] = (await db.getAll(n)) as Rows[string];
  return out;
}

export async function clearStores(stores: StoreName[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(stores, "readwrite");
  for (const s of stores) tx.objectStore(s).clear();
  await tx.done;
  await reloadAll();
}

/** Deletes every record, photos and PIN included, and starts over with the generic starter. */
export async function deleteEverything(): Promise<void> {
  const fresh = freshRows();
  const rows: Rows = {};
  for (const s of ALL_STORES) rows[s] = fresh[s] ?? [];
  await replaceStores(rows);
}

export async function countRows(): Promise<Record<string, number>> {
  const db = await getDB();
  const out: Record<string, number> = {};
  for (const s of ALL_STORES) out[s] = await db.count(s);
  return out;
}
