import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { deskCustomers, orders } from "@/db/schema";
import { cleanOrderForm } from "./contract-template";
import { findPosCustomer, posConnected, PosError, savePosCustomer } from "./salesplay";

/**
 * Sends a front desk sign-in to the POS as a customer: found by phone number, then created or updated. Only the
 * customer goes there (name, phone, email, the permission to contact, and the mailing address when the office typed
 * one). Never an order, a price or a note about the order.
 */

const MARK = "Permission to contact:";

/** "Permission to contact: Yes (15 Dec 2026)": our one line in the POS customer's notes. */
export function consentLine(consent: boolean, when: Date): string {
  return `${MARK} ${consent ? "Yes" : "No"} (${when.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })})`;
}

/**
 * The POS notes with our line in them. The notes are shared (the store's own device writes sign-up details there), so
 * everything already there is kept; only an earlier line of ours is replaced.
 */
export function notesWithConsent(existing: string, line: string): string {
  const kept = existing
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith(MARK))
    .join("\n")
    .trim();
  return kept ? `${kept}\n${line}` : line;
}

/** The mailing address the office typed on the newest customer (order) started from this sign-in. */
function addressOf(deskId: number) {
  const rows = db.select({ form: orders.orderForm }).from(orders).where(eq(orders.deskCustomerId, deskId)).orderBy(desc(orders.id)).all();
  for (const r of rows) {
    const f = cleanOrderForm(r.form);
    if (f.address || f.city || f.state) return { address: f.address, city: f.city, region: f.state };
  }
  return {};
}

export type PosSyncResult = "off" | "sent" | "error" | "not-found";

/**
 * Sends one sign-in to the POS and writes down how it went (the POS id and store credit, or the problem). "off" when
 * the POS is not connected: nothing is sent and nothing is written.
 */
export async function syncDeskCustomer(deskId: number): Promise<PosSyncResult> {
  const c = db.select().from(deskCustomers).where(eq(deskCustomers.id, deskId)).get();
  if (!c) return "not-found";
  if (!posConnected()) return "off";
  try {
    if (!c.phone) throw new PosError("No phone number, so the POS cannot match this customer.");
    const found = await findPosCustomer(c.phone);
    const line = consentLine(c.consent, c.createdAt);
    const ours = addressOf(deskId);
    await savePosCustomer({
      id: found?.id,
      firstName: c.firstName,
      lastName: c.lastName,
      phone: c.phone,
      email: c.email || found?.email,
      countryCode: found?.countryCode || "US",
      description: notesWithConsent(found?.description ?? "", line),
      // what the POS already has is sent back with an update, so nothing we did not mean to change can be emptied
      address: ours.address || found?.address,
      city: ours.city || found?.city,
      region: ours.region || found?.region,
      postalCode: found?.postalCode,
      customerCode: found?.customerCode,
    });
    // a new customer's id is only known by looking them up again
    const now = found ?? (await findPosCustomer(c.phone));
    db.update(deskCustomers)
      .set({ posId: now?.id ?? null, posPoints: now?.points || null, posSyncedAt: new Date(), posError: null })
      .where(eq(deskCustomers.id, deskId))
      .run();
    return "sent";
  } catch (e) {
    const message = e instanceof PosError ? e.message : "Something went wrong sending to the POS.";
    db.update(deskCustomers).set({ posError: message }).where(eq(deskCustomers.id, deskId)).run();
    return "error";
  }
}

/** The same, without waiting: the tablet and the office's Save never wait for the POS, and never fail because of it. */
export function syncDeskCustomerSoon(deskId: number): void {
  if (!posConnected()) return;
  void syncDeskCustomer(deskId).catch(() => {});
}
