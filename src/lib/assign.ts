import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { masters, orderMasters, orders } from "@/db/schema";

type Tx = Pick<typeof db, "select" | "insert" | "delete">;

/** SQL condition: this master is one of the order's masters (the main one on the order, or one added to the list). Drafts count: for the office's lists. */
// The list (order_masters) decides: every saved order has its main master in it too. A draft started at the Front desk has
// no row yet ("no master chosen"); its orders.master_id only holds a stand-in because the column cannot be empty.
export const assignedTo = (masterId: number) =>
  sql`exists (select 1 from ${orderMasters} where ${orderMasters.orderId} = ${orders.id} and ${orderMasters.masterId} = ${masterId})`;

/** SQL condition for everything a master sees: his order, and the office has SENT it (a draft is invisible to him). */
export const mine = (masterId: number) => and(assignedTo(masterId), isNotNull(orders.sentAt))!;

/** Every master of an order: the main one first, then the others. Empty for a Front desk draft whose master is not chosen yet. */
export function assignedMasterIds(orderId: number, tx: Tx = db): number[] {
  const o = tx.select({ m: orders.masterId }).from(orders).where(eq(orders.id, orderId)).get();
  if (!o) return [];
  const listed = tx.select({ m: orderMasters.masterId }).from(orderMasters).where(eq(orderMasters.orderId, orderId)).all().map((e) => e.m);
  return listed.includes(o.m) ? [o.m, ...listed.filter((m) => m !== o.m)] : listed;
}

/** Does the order have a master yet? (A draft started at the Front desk may not.) */
export const hasMaster = (orderId: number, tx: Tx = db): boolean => assignedMasterIds(orderId, tx).length > 0;

export function isAssigned(masterId: number, orderId: number, tx: Tx = db): boolean {
  const sent = tx.select({ s: orders.sentAt }).from(orders).where(eq(orders.id, orderId)).get()?.s;
  return !!sent && assignedMasterIds(orderId, tx).includes(masterId);
}

/** Replace an order's master list. The first id stays the order's main master (the one the lists group it under). */
export function setAssignedMasters(tx: Tx, orderId: number, masterIds: number[]): void {
  tx.delete(orderMasters).where(eq(orderMasters.orderId, orderId)).run();
  for (const masterId of new Set(masterIds)) tx.insert(orderMasters).values({ orderId, masterId }).run();
}

/** Clean a submitted list: whole numbers only, no repeats. */
export const cleanMasterIds = (ids: unknown[]): number[] => [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))];

/** Names of an order's masters, for the admin lists. */
export function masterNames(orderId: number): string[] {
  return assignedMasterIds(orderId).map((id) => db.select({ n: masters.name }).from(masters).where(eq(masters.id, id)).get()?.n ?? "");
}
