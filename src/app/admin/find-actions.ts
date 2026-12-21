"use server";

import { desc, eq, like, or } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { orderNo } from "@/lib/order-no";

export type FoundCustomer = { id: number; no: string; name: string; state: string };

/** The menu's Find box: customers by name, or by order number when a number is typed. Newest first, at most 6. */
export async function findCustomersAction(q: string): Promise<FoundCustomer[]> {
  await requireAdmin();
  const text = q.trim().slice(0, 60);
  if (text.length < 2 && !/^\d+$/.test(text)) return [];
  const n = /^#?(\d+)$/.exec(text);
  const safe = text.replace(/[%_]/g, " ");
  return db
    .select({ id: orders.id, orderNumber: orders.orderNumber, name: orders.customerName, status: orders.status, sentAt: orders.sentAt, createdAt: orders.createdAt })
    .from(orders)
    .where(n ? or(eq(orders.orderNumber, Number(n[1])), like(orders.customerName, `%${safe}%`)) : like(orders.customerName, `%${safe}%`))
    .orderBy(desc(orders.id))
    .limit(6)
    .all()
    .map((o) => ({
      id: o.id,
      no: orderNo(o.orderNumber, o.createdAt),
      name: o.name,
      state: o.status !== "active" ? o.status : o.sentAt ? "" : "draft",
    }));
}
