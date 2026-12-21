import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { getSetting, setSetting } from "./settings";
import { DEFAULT_BODY, cleanBodyConfig, type BodyConfig, type CustomerBody } from "./body-measure";
import { bodyFormOf, type BodyForm } from "./body-form";
import { pickerGroups } from "./templates";

const KEY = "body_measurements";

/** The office's body measurement list and notes (Settings > Body measurements). Nothing saved yet = the usual list. */
export function bodyConfig(): BodyConfig & { custom: boolean } {
  try {
    const v = JSON.parse(getSetting(KEY) || "null") as { rows?: unknown; tags?: unknown } | null;
    // a list saved before the tags existed keeps the usual tags
    if (v && Array.isArray(v.rows)) return { ...cleanBodyConfig(Array.isArray(v.tags) ? v : { ...v, tags: DEFAULT_BODY.tags }), custom: true };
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

/** The Body measurements block for a customer form: the office's list with what is saved, and its item names for naming a comment. */
export function bodyFormFor(saved: CustomerBody | null | undefined): BodyForm {
  const names = [...new Set(pickerGroups().flatMap((g) => g.items.map((i) => i.name)))];
  return bodyFormOf(saved, bodyConfig(), names);
}

/**
 * The customer a Front desk save goes to: the newest one started from this sign-in that is still a draft no master
 * has seen. Saving the form again changes that customer instead of making the same one again. None: a new one is made.
 */
export function deskDraftId(deskCustomerId: number): number | null {
  return (
    db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.deskCustomerId, deskCustomerId), eq(orders.status, "active"), isNull(orders.sentAt)))
      .orderBy(desc(orders.id))
      .limit(1)
      .get()?.id ?? null
  );
}

/** The body measurements saved last for a front desk sign-in (on any customer started from it): the person's own. */
export function deskBody(deskCustomerId: number): CustomerBody | null {
  const draft = deskDraftId(deskCustomerId);
  const own = draft ? db.select({ body: orders.body }).from(orders).where(eq(orders.id, draft)).get()?.body : null;
  if (own) return own; // the customer the form will save to
  return (
    db
      .select({ body: orders.body })
      .from(orders)
      .where(and(eq(orders.deskCustomerId, deskCustomerId), isNotNull(orders.body)))
      .orderBy(desc(orders.id))
      .limit(1)
      .get()?.body ?? null
  );
}

/** Saves a customer's body measurements. Office only: the master is not told, he never sees them. */
export function saveOrderBody(orderId: number, body: CustomerBody | null): void {
  db.update(orders).set({ body }).where(eq(orders.id, orderId)).run();
}
