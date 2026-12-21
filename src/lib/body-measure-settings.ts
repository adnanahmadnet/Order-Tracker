import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { getSetting, setSetting } from "./settings";
import { DEFAULT_BODY, cleanBodyConfig, type BodyConfig, type CustomerBody } from "./body-measure";

const KEY = "body_measurements";

/** The office's body measurement list and notes (Settings > Body measurements). Nothing saved yet = the usual list. */
export function bodyConfig(): BodyConfig & { custom: boolean } {
  try {
    const v = JSON.parse(getSetting(KEY) || "null") as { rows?: unknown } | null;
    if (v && Array.isArray(v.rows)) return { ...cleanBodyConfig(v), custom: true };
  } catch {
    // a broken value: fall back to the usual list
  }
  return { ...DEFAULT_BODY, custom: false };
}

export function saveBodyConfig(raw: unknown): BodyConfig {
  const cfg = cleanBodyConfig(raw);
  setSetting(KEY, JSON.stringify(cfg));
  return cfg;
}

/** Back to the usual list. What customers already have filled in stays. */
export function resetBodyConfig() {
  setSetting(KEY, "");
}

/** Saves a customer's body measurements. Office only: the master is not told, he never sees them. */
export function saveOrderBody(orderId: number, body: CustomerBody | null): void {
  db.update(orders).set({ body }).where(eq(orders.id, orderId)).run();
}
