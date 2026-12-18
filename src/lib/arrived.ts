import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, type orders } from "@/db/schema";
import { getDeskCustomer } from "./desk";
import { getOrder, listItems } from "./orders";
import { shippableItems } from "./shipping";

/**
 * Sent items that reached the shop: the office ticks what it received and checked, then tells the customer by WhatsApp.
 * Office only. A remake or "Take back" clears both times (remake.ts, shipping.ts), so the item can arrive again.
 */

/** The phone number to reach a customer on: the one the office typed, else the one from the front desk. "" = none. */
export function customerPhone(order: Pick<typeof orders.$inferSelect, "customerPhone" | "deskCustomerId">): string {
  return order.customerPhone || (order.deskCustomerId ? getDeskCustomer(order.deskCustomerId)?.phone : "") || "";
}

/** "15 Dec 2026". Made on the server, so the day does not change with the browser's time zone. */
const day = (d: Date | null) => (d ? d.toLocaleDateString("en-GB", { dateStyle: "medium" }) : null);

export type Arrival = { id: number; label: string; kind: string; arrivedAt: string | null; toldAt: string | null }; // the days, in words

/** What can have arrived at the shop: the sent items, or every item once the customer is complete. None when cancelled. */
export function arrivals(orderId: number): Arrival[] {
  const o = getOrder(orderId);
  if (!o || o.status === "cancelled") return [];
  const complete = o.status === "completed" || (o.status === "archived" && o.archivedFrom === "completed");
  const sent = new Set(shippableItems(orderId).filter((i) => i.shippedIn !== null).map((i) => i.id));
  return listItems(orderId)
    .filter((i) => complete || sent.has(i.id))
    .map((i) => ({ id: i.id, label: i.label, kind: i.snapshot.templateName, arrivedAt: day(i.arrivedAt), toldAt: day(i.customerToldAt) }));
}

/** Ticks or unticks one item as received and checked. Unticking also forgets that the customer was told about it. */
export function setArrived(orderId: number, itemId: number, on: boolean): void {
  const now = arrivals(orderId).find((i) => i.id === itemId);
  if (!now || !!now.arrivedAt === on) return;
  db.update(orderItems).set(on ? { arrivedAt: new Date() } : { arrivedAt: null, customerToldAt: null }).where(eq(orderItems.id, itemId)).run();
}

/** The office opened the message for these items (on), or says it was not sent after all (off). Only arrived items count. */
export function setTold(orderId: number, itemIds: number[], on: boolean): void {
  const ids = arrivals(orderId).filter((i) => i.arrivedAt && itemIds.includes(i.id)).map((i) => i.id);
  if (ids.length) db.update(orderItems).set({ customerToldAt: on ? new Date() : null }).where(and(eq(orderItems.orderId, orderId), inArray(orderItems.id, ids))).run();
}

/** For the Shipments page: "waiting" = something arrived and the customer was not told; a day = told, with how many of these items when not all. */
export function toldState(itemIds: number[]): string | null {
  const rows = itemIds.length ? db.select({ a: orderItems.arrivedAt, t: orderItems.customerToldAt }).from(orderItems).where(inArray(orderItems.id, itemIds)).all() : [];
  if (rows.some((r) => r.a && !r.t)) return "waiting";
  const told = rows.flatMap((r) => (r.t ? [r.t.getTime()] : []));
  if (told.length === 0) return null;
  return `${day(new Date(Math.max(...told)))}${told.length < rows.length ? ` (${told.length} of ${rows.length} items)` : ""}`;
}

/** For the Shipments page: when each of these items arrived at the shop and when the customer was told, in words (null = not yet). */
export function arrivalDays(itemIds: number[]): Map<number, { arrived: string | null; told: string | null }> {
  const rows = itemIds.length ? db.select({ id: orderItems.id, a: orderItems.arrivedAt, t: orderItems.customerToldAt }).from(orderItems).where(inArray(orderItems.id, itemIds)).all() : [];
  return new Map(rows.map((r) => [r.id, { arrived: day(r.a), told: day(r.t) }]));
}
