import { and, asc, eq, max, sql } from "drizzle-orm";
import { db } from "@/db";
import { masterNumbers, masters, orders } from "@/db/schema";
import { assignedMasterIds, mine } from "./assign";

/**
 * A master counts his own orders: 1, 2, 3... in the order they were sent to him, whatever the office's order
 * number is. A number is given once and kept for good (also after the order is finished, or he is taken off it),
 * so his list has no missing numbers and "your order 7" always means the same order.
 *
 * Numbers are given here, the first time anything asks for them: every sent order of his that has none yet gets
 * the next one, oldest sent first. Every screen, printout and message reads through this, so nothing else has to
 * remember to give a number.
 */
export function masterNumbersOf(masterId: number): Map<number, number> {
  const missing = db
    .select({ id: orders.id })
    .from(orders)
    .where(and(mine(masterId), sql`not exists (select 1 from ${masterNumbers} where ${masterNumbers.orderId} = ${orders.id} and ${masterNumbers.masterId} = ${masterId})`))
    .orderBy(asc(orders.sentAt), asc(orders.id))
    .all();
  if (missing.length > 0) {
    db.transaction((tx) => {
      let n = tx.select({ n: max(masterNumbers.number) }).from(masterNumbers).where(eq(masterNumbers.masterId, masterId)).get()?.n ?? 0;
      for (const o of missing) tx.insert(masterNumbers).values({ masterId, orderId: o.id, number: ++n }).onConflictDoNothing().run();
    });
  }
  return new Map(db.select().from(masterNumbers).where(eq(masterNumbers.masterId, masterId)).all().map((r) => [r.orderId, r.number]));
}

/** This master's own number for one order, or null when the order is not his (or not sent yet). */
export function masterNumber(masterId: number, orderId: number): number | null {
  return masterNumbersOf(masterId).get(orderId) ?? null;
}

/** The number a master is shown for an order: his own, and the office's only if he somehow has none. */
export function numberFor(masterId: number, orderId: number, officeNumber: number): number {
  return masterNumber(masterId, orderId) ?? officeNumber;
}

/** For the office: each master of an order with his own number for it ("Naeem: his order 3"). Empty for a draft. */
export function orderMasterNumbers(orderId: number): { masterId: number; name: string; number: number }[] {
  const out: { masterId: number; name: string; number: number }[] = [];
  for (const masterId of assignedMasterIds(orderId)) {
    const number = masterNumber(masterId, orderId);
    const name = db.select({ n: masters.name }).from(masters).where(eq(masters.id, masterId)).get()?.n;
    if (number !== null && name) out.push({ masterId, name, number });
  }
  return out;
}
