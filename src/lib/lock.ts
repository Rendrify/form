// PIN lock. This is a privacy screen in front of the app; it does not encrypt
// the data in IndexedDB. Only a salted PBKDF2 hash of the PIN is stored.

import { useSyncExternalStore } from "react";
import { getOne, put, remove } from "./db";

/** New PINs are four digits. A longer PIN set by an earlier version still works. */
export const PIN_LENGTH = 4;
const ITERATIONS = 150_000;

export interface PinRecord {
  id: "pin";
  salt: string;
  hash: string;
  iterations: number;
  length: number;
}

const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, 256);
  return b64(bits);
}

export const validPin = (pin: string) => /^\d{4}$/.test(pin);

export async function setPin(pin: string): Promise<void> {
  if (!validPin(pin)) throw new Error("PIN-koden ska vara fyra siffror.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(pin, salt, ITERATIONS);
  // The person setting the PIN is already in; keep this session open.
  unlock();
  await put<PinRecord>("kv", { id: "pin", salt: b64(salt), hash, iterations: ITERATIONS, length: pin.length });
  resetAttempts();
}

export async function checkPin(pin: string): Promise<boolean> {
  const rec = await getOne<PinRecord>("kv", "pin");
  if (!rec) return true;
  const hash = await derive(pin, unb64(rec.salt), rec.iterations);
  // Compare in constant time.
  let diff = hash.length ^ rec.hash.length;
  for (let i = 0; i < Math.min(hash.length, rec.hash.length); i++) diff |= hash.charCodeAt(i) ^ rec.hash.charCodeAt(i);
  return diff === 0;
}

export async function clearPin(): Promise<void> {
  await remove("kv", "pin");
  resetAttempts();
}

// ---------------------------------------------------------------------------
// Failed attempts. After 5 wrong PINs, each further mistake doubles a wait,
// starting at 30 seconds and capped at 15 minutes.
// ---------------------------------------------------------------------------

const ATTEMPTS_KEY = "form-pin-attempts";
const FREE_TRIES = 5;

interface Attempts {
  fails: number;
  until: number;
}

export function readAttempts(): Attempts {
  try {
    return { fails: 0, until: 0, ...JSON.parse(localStorage.getItem(ATTEMPTS_KEY) ?? "{}") };
  } catch {
    return { fails: 0, until: 0 };
  }
}

export function recordFailure(): Attempts {
  const a = readAttempts();
  const fails = a.fails + 1;
  const wait = fails >= FREE_TRIES ? Math.min(15 * 60_000, 30_000 * 2 ** (fails - FREE_TRIES)) : 0;
  const next = { fails, until: wait ? Date.now() + wait : 0 };
  localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(next));
  return next;
}

export function resetAttempts() {
  try {
    localStorage.removeItem(ATTEMPTS_KEY);
  } catch {}
}

export const triesLeft = (a: Attempts) => Math.max(0, FREE_TRIES - a.fails);

// ---------------------------------------------------------------------------
// Unlocked state lives in memory only, so every launch or reload starts locked.
// ---------------------------------------------------------------------------

let unlocked = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((fn) => fn());

export function unlock() {
  unlocked = true;
  emit();
}

export function lock() {
  unlocked = false;
  emit();
}

export function useUnlocked(): boolean {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    () => unlocked,
    () => false,
  );
}
