import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { itemChecks, orderItems, orders, receivers, shipmentItems, shipments, type FieldDef } from "@/db/schema";
import { arrivals, setArrived } from "./arrived";
import { displayValue } from "./items";
import { itemStatesOfOrder } from "./item-search";
import { MISSING_KEY, rowState, sameAnswer } from "./receiving-compare";
import { onCheck } from "./slip-fields";

/**
 * The shop's receiving employee: for each sent item he ticks "received", and for the boxes the office chose
 * ("Check when it arrives" in the item builder) he types what he found next to what was ordered. A difference is
 * a problem the office sees. Office and this employee only: a master never sees any of it.
 */

const isBlank = (v: string | undefined) => v === undefined || v.trim() === "";

export { sameAnswer, rowState, MISSING_KEY };

/** The boxes of an item that are checked on arrival and have an answer (an empty box is not shown). */
export function checkFields(fields: FieldDef[], values: Record<string, string>): FieldDef[] {
  return fields.filter((f) => onCheck(f) && !isBlank(values[f.key]));
}

export type CheckRow = {
  key: string;
  label: string;
  type: FieldDef["type"];
  choices: string[]; // for a dropdown, choose-one or choose-many box: what he can pick (yes/no: yes, no)
  ordered: string; // as the office typed it, with its unit
  raw: string; // the ordered answer as stored, what the comparing uses
  received: string | null;
  note: string; // what he wrote with "Raise issue" ("" = none)
  status: "open" | "ok" | "issue"; // open = nothing entered; issue = not the same, or an issue raised
  resolved: boolean;
  checkId: number | null;
};

function rowsOf(item: { id: number; snapshot: { fields: FieldDef[] }; values: Record<string, string> }, saved: Map<string, typeof itemChecks.$inferSelect>): CheckRow[] {
  return checkFields(item.snapshot.fields, item.values).map((f) => {
    const s = saved.get(f.key);
    const raw = item.values[f.key];
    const status = rowState(raw, s?.received ?? "", s?.note ?? "");
    return { key: f.key, label: f.label, type: f.type, choices: f.type === "yesno" ? ["yes", "no"] : f.type === "select" || f.type === "radio" || f.type === "checkboxes" ? f.options ?? [] : [], ordered: displayValue(f, raw), raw, received: s?.received || null, note: s?.note ?? "", status, resolved: !!s?.resolvedAt && status === "issue", checkId: s?.id ?? null };
  });
}

function savedChecks(itemIds: number[]) {
  const by = new Map<number, Map<string, typeof itemChecks.$inferSelect>>();
  if (itemIds.length === 0) return by;
  for (const c of db.select().from(itemChecks).where(inArray(itemChecks.itemId, itemIds)).all()) {
    if (!by.has(c.itemId)) by.set(c.itemId, new Map());
    by.get(c.itemId)!.set(c.fieldKey, c);
  }
  return by;
}

export type ReceivingItem = {
  id: number;
  label: string;
  kind: string;
  /** received = ticked in; waiting = sent, not ticked yet; missing = sent, but he reported it was not in the box;
   *  ready = finished but not sent; making = still in production */
  state: "received" | "waiting" | "missing" | "ready" | "making";
  stage: string | null; // the step it is at while in production
  told: boolean; // the office already told the customer: it cannot be un-ticked here
  arrivedAt: number | null; // when it was ticked in (ms)
  checks: CheckRow[];
  issues: number; // differences not yet dealt with (a "not in the box" report counts as one)
  missing: { note: string; resolved: boolean } | null; // his "not in the box" report, while the item is not received
};
export type ReceivingOrder = { id: number; number: number; createdAt: Date | null; customer: string; items: ReceivingItem[]; toReceive: number };

/** Orders with at least one item in a sent shipment (and not cancelled or put away), newest first. */
function orderIdsWithSentItems(): number[] {
  const rows = db
    .selectDistinct({ id: orders.id })
    .from(shipmentItems)
    .innerJoin(shipments, eq(shipmentItems.shipmentId, shipments.id))
    .innerJoin(orderItems, eq(shipmentItems.itemId, orderItems.id))
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(and(eq(shipments.status, "submitted"), isNull(shipmentItems.returnedAt), inArray(orders.status, ["active", "completed"])))
    .orderBy(desc(orders.id))
    .all();
  return rows.map((r) => r.id);
}

function viewOf(orderId: number): ReceivingOrder | null {
  const o = db.select().from(orders).where(eq(orders.id, orderId)).get();
  if (!o) return null;
  const items = db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).orderBy(orderItems.position).all();
  const sent = new Set(arrivals(orderId).map((a) => a.id)); // what the shop can receive: the sent items
  const state = new Map(itemStatesOfOrder(orderId).map((s) => [s.itemId, s]));
  const saved = savedChecks(items.map((i) => i.id));
  const out: ReceivingItem[] = items.map((i) => {
    const st = state.get(i.id);
    const isSent = sent.has(i.id);
    const checks = isSent ? rowsOf(i, saved.get(i.id) ?? new Map()) : [];
    const m = isSent && !i.arrivedAt ? saved.get(i.id)?.get(MISSING_KEY) : undefined;
    return {
      id: i.id,
      label: i.label,
      kind: i.snapshot.templateName,
      state: isSent ? (i.arrivedAt ? "received" : m ? "missing" : "waiting") : st?.state === "ready" ? "ready" : "making",
      stage: isSent ? null : st?.stage ?? null,
      told: !!i.customerToldAt,
      arrivedAt: i.arrivedAt ? i.arrivedAt.getTime() : null,
      checks,
      issues: checks.filter((c) => c.status === "issue" && !c.resolved).length + (m && !m.resolvedAt ? 1 : 0),
      missing: m ? { note: m.note, resolved: !!m.resolvedAt } : null,
    };
  });
  return { id: o.id, number: o.orderNumber, createdAt: o.createdAt, customer: o.customerName, items: out, toReceive: out.filter((i) => i.state === "waiting" || i.state === "missing").length };
}

/** "waiting": customers with a sent item still to receive. "done": customers whose sent items were all received. */
export function receivingOrders(tab: "waiting" | "done", q = ""): ReceivingOrder[] {
  const needle = q.trim().toLowerCase();
  const list: ReceivingOrder[] = [];
  for (const id of orderIdsWithSentItems()) {
    const v = viewOf(id);
    if (!v) continue;
    if (needle && !`${v.customer} ${v.number}`.toLowerCase().includes(needle)) continue;
    if ((v.toReceive > 0) === (tab === "waiting")) list.push(v);
    if (list.length >= 80) break;
  }
  return list;
}

/** Does this item's customer still have a sent item waiting to be received? (After the last tick the customer moves to the Received tab.) */
export function customerStillWaiting(itemId: number): boolean {
  const i = db.select({ orderId: orderItems.orderId }).from(orderItems).where(eq(orderItems.id, itemId)).get();
  return !!i && (viewOf(i.orderId)?.toReceive ?? 0) > 0;
}

/** How many customers still have something to receive (the employee's badge). */
export function toReceiveCount(): number {
  return orderIdsWithSentItems().filter((id) => (viewOf(id)?.toReceive ?? 0) > 0).length;
}

/** Ticks a sent item as received, or takes the tick back (not once the office told the customer). */
export function receiveItem(itemId: number, on: boolean): boolean {
  const i = db.select({ orderId: orderItems.orderId, told: orderItems.customerToldAt }).from(orderItems).where(eq(orderItems.id, itemId)).get();
  if (!i) return false;
  if (!on && i.told) return false;
  setArrived(i.orderId, itemId, on);
  if (on) clearMissing(itemId); // found after all
  return true;
}

const clearMissing = (itemId: number) => db.delete(itemChecks).where(and(eq(itemChecks.itemId, itemId), eq(itemChecks.fieldKey, MISSING_KEY))).run();

/**
 * "Not in the box": the master sent this item but the employee did not find it. Only a sent item that is not received;
 * the office sees it as a problem until it deals with it. `on` false takes the report back. His words are optional.
 */
export function markMissing(itemId: number, receiverId: number | null, on: boolean, note = ""): boolean {
  const i = db.select().from(orderItems).where(eq(orderItems.id, itemId)).get();
  if (!i || !arrivals(i.orderId).some((a) => a.id === itemId)) return false;
  if (!on) {
    clearMissing(itemId);
    return true;
  }
  if (i.arrivedAt) return false;
  const words = note.trim().slice(0, 500);
  const was = savedChecks([itemId]).get(itemId)?.get(MISSING_KEY);
  if (!was) db.insert(itemChecks).values({ itemId, fieldKey: MISSING_KEY, received: "", note: words, receiverId }).run();
  else if (was.note !== words) db.update(itemChecks).set({ note: words, receiverId, checkedAt: new Date(), resolvedAt: null }).where(eq(itemChecks.id, was.id)).run();
  return true;
}

/**
 * Saves what he found for the boxes of one sent item, and what he wrote with "Raise issue". A box left with neither is
 * taken away. Only boxes marked "Check when it arrives". A box missing from `entries` / `notes` keeps what it had.
 */
export function saveReceived(itemId: number, receiverId: number | null, entries: Record<string, string>, notes: Record<string, string> = {}): boolean {
  const i = db.select().from(orderItems).where(eq(orderItems.id, itemId)).get();
  if (!i || !arrivals(i.orderId).some((a) => a.id === itemId)) return false;
  const ok = new Set(checkFields(i.snapshot.fields, i.values).map((f) => f.key));
  const old = savedChecks([itemId]).get(itemId) ?? new Map();
  for (const key of new Set([...Object.keys(entries), ...Object.keys(notes)])) {
    if (!ok.has(key)) continue;
    const was = old.get(key);
    const received = key in entries ? entries[key].trim().replace(/\s+/g, " ").slice(0, 200) : (was?.received ?? "");
    const note = key in notes ? notes[key].trim().slice(0, 500) : (was?.note ?? "");
    if (!received && !note) {
      if (was) db.delete(itemChecks).where(eq(itemChecks.id, was.id)).run();
    } else if (!was) {
      db.insert(itemChecks).values({ itemId, fieldKey: key, received, note, receiverId }).run();
    } else if (was.received !== received || was.note !== note) {
      // something new to look at: a difference dealt with earlier is open again
      db.update(itemChecks).set({ received, note, receiverId, checkedAt: new Date(), resolvedAt: null }).where(eq(itemChecks.id, was.id)).run();
    }
  }
  return true;
}

// ------------------------------------------------------------ what the office sees

export type Issue = {
  checkId: number;
  orderId: number;
  orderNumber: number;
  createdAt: Date | null;
  customer: string;
  itemId: number;
  item: string;
  label: string;
  ordered: string;
  received: string; // "" when he only raised an issue
  note: string; // what he wrote with "Raise issue" (or with "Not in the box")
  missing: boolean; // the whole item was not in the box (label and ordered are then about the item)
  checkedAt: Date;
  resolved: boolean;
  by: string | null; // the employee who counted it
};

/** Every difference found, newest first (a cancelled customer's are left out). The office edits an order later: it is compared with today's answer. */
export function issues(onlyOpen = true): Issue[] {
  const rows = db
    .select({ c: itemChecks, i: orderItems, o: orders, by: receivers.name })
    .from(itemChecks)
    .innerJoin(orderItems, eq(itemChecks.itemId, orderItems.id))
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .leftJoin(receivers, eq(itemChecks.receiverId, receivers.id))
    .orderBy(desc(itemChecks.checkedAt))
    .all();
  const out: Issue[] = [];
  for (const { c, i, o, by } of rows) {
    if (o.status === "cancelled") continue;
    if (c.fieldKey === MISSING_KEY) {
      if (i.arrivedAt) continue; // it turned up
      const resolved = !!c.resolvedAt;
      if (onlyOpen && resolved) continue;
      out.push({ checkId: c.id, orderId: o.id, orderNumber: o.orderNumber, createdAt: o.createdAt, customer: o.customerName, itemId: i.id, item: i.label, label: "Not in the box", ordered: "", received: "", note: c.note, missing: true, checkedAt: c.checkedAt, resolved, by });
      continue;
    }
    const f = i.snapshot.fields.find((x) => x.key === c.fieldKey);
    const raw = i.values[c.fieldKey];
    if (!f || isBlank(raw) || rowState(raw, c.received, c.note) !== "issue") continue;
    const resolved = !!c.resolvedAt;
    if (onlyOpen && resolved) continue;
    out.push({ checkId: c.id, orderId: o.id, orderNumber: o.orderNumber, createdAt: o.createdAt, customer: o.customerName, itemId: i.id, item: i.label, label: f.label, ordered: displayValue(f, raw), received: c.received, note: c.note, missing: false, checkedAt: c.checkedAt, resolved, by });
  }
  return out;
}

export const issueCount = () => issues(true).length;

/** The numbers on top of both Receiving screens. */
export function receivingSummary(now = new Date()) {
  const ids = orderIdsWithSentItems();
  const views = ids.map(viewOf).filter((v): v is ReceivingOrder => !!v);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const today = views.flatMap((v) => v.items).filter((i) => i.state === "received" && (i.arrivedAt ?? 0) >= start).length;
  return {
    customersWaiting: views.filter((v) => v.toReceive > 0).length,
    itemsWaiting: views.reduce((n, v) => n + v.toReceive, 0),
    receivedToday: today,
    openIssues: issueCount(),
  };
}

/** The office dealt with a difference (or opens it again). */
export function resolveIssue(checkId: number, on: boolean): void {
  db.update(itemChecks).set({ resolvedAt: on ? new Date() : null }).where(eq(itemChecks.id, checkId)).run();
}
