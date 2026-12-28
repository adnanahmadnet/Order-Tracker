import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { PIN_LOCK_MINUTES, PIN_MAX_ATTEMPTS } from "./config";
import { currentWorkspace } from "./workspace-context";

// PINs are case-insensitive so "1234a" works on a phone keyboard.
const normalise = (pin: string) => pin.trim().toUpperCase();

export function hashPin(pin: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(normalise(pin), salt, 32);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(normalise(pin), Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(expected, actual);
}

/**
 * A new secret for a link. Outside the main workspace it starts with "<workspace code>.", which is how the server
 * knows whose link it is (a dot never occurs in the random part).
 */
export function newToken(): string {
  const ws = currentWorkspace();
  const random = randomBytes(24).toString("base64url");
  return ws ? `${ws}.${random}` : random;
}

// --- rate limiting (in memory; resets on restart, fine at this scale) ---
const attempts = new Map<string, { count: number; lockedUntil: number }>();
// each workspace counts its own wrong tries
const mine = (key: string) => `${currentWorkspace()}|${key}`;

export function isLocked(key: string, now = Date.now()): boolean {
  const a = attempts.get(mine(key));
  return !!a && a.lockedUntil > now;
}

export function recordFailure(key: string, now = Date.now()): void {
  const a = attempts.get(mine(key)) ?? { count: 0, lockedUntil: 0 };
  a.count += 1;
  if (a.count >= PIN_MAX_ATTEMPTS) {
    a.count = 0;
    a.lockedUntil = now + PIN_LOCK_MINUTES * 60_000;
  }
  attempts.set(mine(key), a);
}

export function clearFailures(key: string): void {
  attempts.delete(mine(key));
}
