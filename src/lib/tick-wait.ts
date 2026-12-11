import { getSetting, setSetting } from "./settings";

const KEY = "cart_tick_seconds";

/**
 * On the master's "Is every item here?" screen: the least time between a tick and the first tick on another customer's
 * order; a faster one is asked about. Ticks inside one customer's order are never asked about.
 */
export const TICK_WAIT = { min: 0, max: 60, usual: 2 };

/** A whole number of seconds inside the allowed range; anything else is the usual 2. */
export function cleanTickWait(v: unknown): number {
  const n = Math.round(Number(v));
  if (v === "" || v === null || v === undefined || !Number.isFinite(n)) return TICK_WAIT.usual;
  return Math.min(TICK_WAIT.max, Math.max(TICK_WAIT.min, n));
}

/** The seconds the office chose (2 until it saves its own; 0 = never ask). */
export function tickWaitSeconds(): number {
  const saved = getSetting(KEY);
  return saved === "" ? TICK_WAIT.usual : cleanTickWait(saved);
}

export function saveTickWait(v: unknown): number {
  const n = cleanTickWait(v);
  setSetting(KEY, String(n));
  return n;
}
