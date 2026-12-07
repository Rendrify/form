// Backup files: plain JSON, or encrypted with a passphrase (AES-GCM, key from
// PBKDF2-SHA-256). Pure apart from Web Crypto, so it runs in tests too.

import { ALL_STORES, type StoreName } from "./db";
import { upgradeRows, type Rows } from "./upgrade";

type Row = { id: string };

export interface Backup {
  app: "FORM";
  version: 2;
  schema: number;
  exportedAt: string;
  includesPhotos: boolean;
  stores: Rows;
}

export interface EncryptedBackup {
  app: "FORM";
  version: 2;
  encrypted: true;
  kdf: { name: "PBKDF2"; hash: "SHA-256"; iterations: number; salt: string };
  iv: string;
  data: string;
}

const ITERATIONS = 310_000;

const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFrom(passphrase: string, salt: Uint8Array, iterations: number) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptBackup(backup: Backup, passphrase: string): Promise<EncryptedBackup> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(passphrase, salt, ITERATIONS);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(backup)));
  return { app: "FORM", version: 2, encrypted: true, kdf: { name: "PBKDF2", hash: "SHA-256", iterations: ITERATIONS, salt: b64(salt) }, iv: b64(iv), data: b64(data) };
}

export class WrongPassphrase extends Error {
  constructor() {
    super("Fel lösenfras, eller så är filen skadad.");
  }
}

export async function decryptBackup(file: EncryptedBackup, passphrase: string): Promise<unknown> {
  const key = await keyFrom(passphrase, unb64(file.kdf.salt), file.kdf.iterations);
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(file.iv) as BufferSource }, key, unb64(file.data) as BufferSource);
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new WrongPassphrase();
  }
}

export function isEncrypted(data: unknown): data is EncryptedBackup {
  const d = data as EncryptedBackup;
  return !!d && d.app === "FORM" && d.encrypted === true && typeof d.data === "string" && typeof d.iv === "string" && !!d.kdf?.salt;
}

function validStores(stores: unknown): stores is Rows {
  if (!stores || typeof stores !== "object") return false;
  for (const [name, rows] of Object.entries(stores)) {
    if (!(ALL_STORES as readonly string[]).includes(name)) return false;
    if (!Array.isArray(rows)) return false;
    if (rows.some((r) => !r || typeof r !== "object" || typeof (r as Row).id !== "string")) return false;
  }
  return true;
}

/**
 * Checks a decrypted backup and returns its stores in the current shape.
 * Backups from the earlier FORM (version 1) are converted on the way in.
 */
export function readBackup(data: unknown): { stores: Rows; includesPhotos: boolean } {
  const b = data as { app?: string; version?: number; stores?: unknown; includesPhotos?: boolean };
  if (!b || b.app !== "FORM" || !validStores(b.stores)) throw new Error("Det här är ingen säkerhetskopia från FORM.");
  if (b.version === 1) {
    const old = b.stores;
    return { stores: { ...old, ...upgradeRows(old) }, includesPhotos: !!b.includesPhotos };
  }
  if (b.version === 2) return { stores: b.stores, includesPhotos: !!b.includesPhotos };
  throw new Error("Säkerhetskopian kommer från en nyare version av FORM.");
}

/** The stores to replace when restoring. Photos stay if the backup has none. */
export function restorePlan(stores: Rows, includesPhotos: boolean, currentPin: Row | undefined): Rows {
  const out: Rows = {};
  for (const s of ALL_STORES) {
    if (!includesPhotos && (s === "photos" || s === "photoData")) continue;
    out[s] = (stores[s] ?? []) as Rows[string];
  }
  // The PIN belongs to this device, not to the data.
  const kv = (out.kv ?? []).filter((r) => r.id !== "pin");
  out.kv = currentPin ? [...kv, currentPin as (typeof kv)[number]] : kv;
  return out;
}

export function makeBackup(stores: Rows, includesPhotos: boolean, schema: number): Backup {
  const clean: Rows = {};
  for (const [name, rows] of Object.entries(stores)) {
    if (!includesPhotos && (name === "photos" || name === "photoData")) continue;
    clean[name as StoreName] = name === "kv" ? (rows ?? []).filter((r) => r.id !== "pin") : rows;
  }
  return { app: "FORM", version: 2, schema, exportedAt: new Date().toISOString(), includesPhotos, stores: clean };
}
