import { and, asc, desc, eq, gt, gte, inArray, isNotNull, lt, max, isNull } from "drizzle-orm";
import { db } from "@/db";
import { contracts, itemStages, masters, orderFiles, orderItems, orderMasters, orders, orderVideos, photos, shipmentItems, shipments, stageEvents, type OrderStatus } from "@/db/schema";
import { remove } from "./storage";
import { cleanValues, fieldProgress, isTextEditable, orderDesigns, withAutoValues, type ItemValues, type NewItem, type OrderDesign } from "./items";
import { createStageRows, orderProgress, referencePhotos } from "./stages";
import { cardTrack, orderStage } from "./track";
import { assignedMasterIds, assignedTo, cleanMasterIds, hasMaster, masterNames, mine, setAssignedMasters } from "./assign";
import { masterNumbersOf, numberFor, orderMasterNumbers } from "./master-number";
import { lastActivityAt, orderFlags } from "./reminders";
import { colourBand, heatOf, type Band } from "./colour";
import { colourRules } from "./colour-rules";
import { CLOSED_VISIBLE_DAYS } from "./config";

export type OrderInput = {
  customerName: string;
  myDueDate: string;
  karigarDueDate: string;
  eventDate?: string | null; // the customer's event; admin only, never shown to a master
  masterId: number; // the main master (the first one)
  masterIds?: number[]; // every master of the order, main one first; leave out for just masterId
  details: string;
  orderForm?: Record<string, string> | null; // the Order Form details (delivery date range, deposit, address, price...); left out = unchanged
  deskCustomerId?: number | null; // the front desk sign-in this customer was started from; left out = unchanged
  customerPhone?: string | null; // typed by the office, see customerPhone() in arrived.ts; left out = unchanged
  designNumber?: string; // the order's own Design Number (kept in capitals); not on the office form any more: left out = unchanged
};

/** A Design Number as it is stored: no spaces at the ends, in capitals. Empty means none. */
export const cleanDesignNumber = (v: string | null | undefined): string | null => (v ?? "").trim().toUpperCase() || null;

/**
 * Why these design numbers cannot be saved, or null when they are fine. Several orders may share a Design Number
 * (changed 17 Nov 2026, client request), so nothing is refused; the function stays so callers do not change.
 */
export function checkDesignNumbers(input: { designNumber?: string | null }, ownId?: number): string | null {
  void input;
  void ownId;
  return null;
}

/** Split the input into the columns of the order and the full list of masters. */
function splitMasters(input: OrderInput) {
  const { masterIds: given, designNumber, ...rest } = input;
  const ids = cleanMasterIds(given?.length ? given : [input.masterId]);
  // no master chosen (a Front desk draft): the column cannot be empty, so it holds the first master as a stand-in; the
  // empty master list is what counts (assignedMasterIds), and the draft cannot be sent until a master is chosen
  const standIn = ids.length ? 0 : (db.select({ id: masters.id }).from(masters).orderBy(asc(masters.id)).get()?.id ?? 0);
  if (!ids.length && !standIn) throw new Error("Add a master first.");
  return {
    cols: {
      ...rest,
      eventDate: input.eventDate?.trim() || null,
      masterId: ids[0] ?? standIn,
      // only when given: saving the office form must not wipe the number an older order already has
      ...(designNumber !== undefined ? { designNumber: cleanDesignNumber(designNumber) } : {}),
    },
    ids,
  };
}

// ---------------------------------------------------------------- admin

/**
 * The office's number for a new customer: the highest number given THIS YEAR plus one, so the first customer of a
 * new year is number 1 again (the year is the server's, which is set to Pakistan time). Earlier years keep theirs.
 */
export function nextOrderNumber(tx: Pick<typeof db, "select"> = db, now = new Date()): number {
  const newYear = new Date(now.getFullYear(), 0, 1);
  const n = tx.select({ n: max(orders.orderNumber) }).from(orders).where(gte(orders.createdAt, newYear)).get()?.n;
  return (n ?? 0) + 1;
}

/**
 * `draft: true` saves the order for the office only; the master sees it after sendOrder(). Without it the order is
 * sent at once (what the older code and tests expect).
 */
export function createOrder(input: OrderInput, items: NewItem[] = [], opts: { draft?: boolean } = {}): number {
  const { cols, ids } = splitMasters(input);
  const bad = checkDesignNumbers(cols);
  if (bad) throw new Error(bad);
  return db.transaction((tx) => {
    const row = { n: nextOrderNumber(tx) - 1, p: tx.select({ p: max(orders.priorityPosition) }).from(orders).get()?.p };
    const res = tx
      .insert(orders)
      .values({
        ...cols,
        orderNumber: (row?.n ?? 0) + 1,
        priorityPosition: (row?.p ?? 0) + 1, // joins the end of the sequence
        sentAt: opts.draft ? null : new Date(),
      })
      .returning({ id: orders.id, orderNumber: orders.orderNumber })
      .get();
    setAssignedMasters(tx, res.id, ids);
    items.forEach((it, i) => {
      const itemId = tx
        .insert(orderItems)
        .values({ orderId: res.id, ...it, values: withAutoValues(it.snapshot.fields, it.values, { ...cols, orderNumber: res.orderNumber }), position: i + 1 })
        .returning({ id: orderItems.id })
        .get().id;
      createStageRows(tx, itemId, it.snapshot.stages ?? []);
    });
    return res.id;
  });
}

/** Makes a draft visible to its master(s). Returns false if it is not a live draft. */
export function sendOrder(id: number): boolean {
  const o = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!o || o.status !== "active" || o.sentAt || !hasMaster(id)) return false; // a Front desk draft needs a master first
  const now = new Date();
  db.update(orders).set({ sentAt: now, updatedAt: now, masterSeenAt: null, masterLastSeenAt: null }).where(eq(orders.id, id)).run();
  return true;
}

/** itemValues: new values per existing item id. hideDesign: items whose "show on Customers list" switch was sent. */
export function updateOrder(id: number, input: OrderInput, itemValues: Map<number, ItemValues> = new Map(), hideDesign: Map<number, boolean> = new Map()): void {
  const { cols, ids } = splitMasters(input);
  const bad = checkDesignNumbers(cols, id);
  if (bad) throw new Error(bad);
  db.transaction((tx) => {
    const old = tx.select().from(orders).where(eq(orders.id, id)).get();
    if (!old) return;
    const now = new Date();
    const before = assignedMasterIds(id, tx);
    const masterChanged = before.length !== ids.length || ids.some((m) => !before.includes(m));
    let itemsChanged = false;
    for (const [itemId, values] of itemValues) {
      const item = tx.select().from(orderItems).where(and(eq(orderItems.id, itemId), eq(orderItems.orderId, id))).get();
      if (!item) continue;
      if (JSON.stringify(item.values) !== JSON.stringify(values)) {
        itemsChanged = true;
        tx.update(orderItems).set({ values }).where(eq(orderItems.id, itemId)).run();
      }
    }
    // only the office's own list changes, so the master is not told
    for (const [itemId, hide] of hideDesign) {
      tx.update(orderItems).set({ hideDesign: hide }).where(and(eq(orderItems.id, itemId), eq(orderItems.orderId, id))).run();
    }
    const visibleChange =
      masterChanged ||
      itemsChanged ||
      old.customerName !== cols.customerName ||
      old.karigarDueDate !== cols.karigarDueDate ||
      old.details !== cols.details;
    tx.update(orders)
      .set({
        ...cols,
        updatedAt: now,
        ...(visibleChange ? { changedForMasterAt: now } : {}),
        // a newly assigned master sees it as New
        ...(masterChanged ? { masterSeenAt: null, masterLastSeenAt: null } : {}),
      })
      .where(eq(orders.id, id))
      .run();
    setAssignedMasters(tx, id, ids);
    // the customer name and delivery date fields follow the order
    for (const item of tx.select().from(orderItems).where(eq(orderItems.orderId, id)).all()) {
      const values = withAutoValues(item.snapshot.fields, item.values, { ...old, ...cols }, old);
      if (JSON.stringify(values) !== JSON.stringify(item.values)) tx.update(orderItems).set({ values }).where(eq(orderItems.id, item.id)).run();
    }
  });
}

/**
 * Move an order up or down. The office passes the order it sits next to in the list it is looking at (`withId`), so an
 * arrow always works as long as there is an order next to it, whoever the master is. Without `withId` it swaps with the
 * next active order of the same master.
 */
export function moveOrder(id: number, dir: "up" | "down", withId?: number): void {
  db.transaction((tx) => {
    const o = tx.select().from(orders).where(eq(orders.id, id)).get();
    if (!o || o.status !== "active") return;
    const given = withId ? tx.select().from(orders).where(eq(orders.id, withId)).get() : undefined;
    const mine = and(
      eq(orders.masterId, o.masterId),
      eq(orders.status, "active"),
    );
    const neighbour =
      given && given.id !== o.id && given.status === "active"
        ? given
        : tx
            .select()
            .from(orders)
            .where(
              and(
                mine,
                dir === "up"
                  ? lt(orders.priorityPosition, o.priorityPosition)
                  : gt(orders.priorityPosition, o.priorityPosition),
              ),
            )
            .orderBy(dir === "up" ? desc(orders.priorityPosition) : asc(orders.priorityPosition))
            .limit(1)
            .get();
    if (!neighbour) return;
    const now = new Date();
    const raised = dir === "up" ? o : neighbour;
    tx.update(orders).set({ priorityPosition: neighbour.priorityPosition }).where(eq(orders.id, o.id)).run();
    tx.update(orders).set({ priorityPosition: o.priorityPosition }).where(eq(orders.id, neighbour.id)).run();
    tx.update(orders).set({ movedUpAt: now }).where(eq(orders.id, raised.id)).run();
  });
}

const ALLOWED: Record<OrderStatus, OrderStatus[]> = {
  active: ["completed", "cancelled"],
  completed: ["archived"],
  cancelled: ["archived"],
  archived: [],
};

/** Status changes. No hard delete: orders are completed/cancelled, then archived. */
export function setStatus(id: number, status: OrderStatus): boolean {
  const o = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!o || !ALLOWED[o.status].includes(status)) return false;
  const now = new Date();
  db.update(orders)
    .set({
      status,
      updatedAt: now,
      ...(status === "archived"
        ? { archivedFrom: o.status === "cancelled" ? ("cancelled" as const) : ("completed" as const) }
        : { closedAt: now, changedForMasterAt: now }),
    })
    .where(eq(orders.id, id))
    .run();
  return true;
}

/**
 * The office takes back a Mark complete or Cancel: a completed or cancelled order becomes active again and the master
 * sees it as Updated. An archived order must be taken out of the archive first (unarchiveOrder). It stays active even when
 * every item was already sent; it completes again when the office marks it so, or when a shipment sends its last item.
 */
export function reopenOrder(id: number): boolean {
  const o = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!o || (o.status !== "completed" && o.status !== "cancelled")) return false;
  const now = new Date();
  db.update(orders).set({ status: "active", closedAt: null, changedForMasterAt: now, updatedAt: now }).where(eq(orders.id, id)).run();
  return true;
}

export function setAllowOutOfSequence(id: number, allow: boolean): void {
  db.update(orders)
    .set({ allowOutOfSequence: allow, updatedAt: new Date() })
    .where(eq(orders.id, id))
    .run();
}

export function getOrder(id: number) {
  return db.select().from(orders).where(eq(orders.id, id)).get();
}

/**
 * The admin's lists: the live orders; the finished ones (completed or cancelled, not yet put away);
 * and the archive (put away, like WhatsApp's Archived chats: out of the main list but kept).
 */
export function listAdminOrders(opts: { masterId?: number; view: "active" | "finished" | "archived"; withDrafts?: boolean }) {
  const rows = db
    .select({ order: orders, masterName: masters.name })
    .from(orders)
    .innerJoin(masters, eq(orders.masterId, masters.id))
    .where(
      and(
        opts.view === "active"
          ? eq(orders.status, "active")
          : opts.view === "archived"
            ? eq(orders.status, "archived")
            : inArray(orders.status, ["completed", "cancelled"]),
        opts.masterId ? assignedTo(opts.masterId) : undefined,
        opts.view !== "active" || opts.withDrafts ? undefined : isNotNull(orders.sentAt), // drafts are only listed where asked (the Customers page)
      ),
    )
    .orderBy(opts.view === "active" ? asc(orders.priorityPosition) : desc(orders.closedAt))
    .all();
  const rules = colourRules();
  const today = new Date();
  return rows.map(({ order, masterName }) => ({
    ...order,
    masterIds: assignedMasterIds(order.id),
    stage: order.status === "active" ? orderStage(order.id) : null,
    ...(order.status === "active" ? { progress: orderProgress(order.id), ...cardInfo(order.id, order.designNumber) } : { progress: { done: 0, total: 0 }, itemLabels: [] as string[], fields: { filled: 0, total: 0 }, topDesign: order.designNumber, designs: [] as OrderDesign[] }),
    masterName: masterNames(order.id).join(", ") || (order.sentAt ? masterName : "No master yet"),
    masterNumbers: orderMasterNumbers(order.id), // each master's own number for this order
    flags: order.status === "active" ? orderFlags(order.karigarDueDate, lastActivityAt(order.id)) : null,
    band: (order.status === "active"
      ? colourBand(order.karigarDueDate, today, rules)
      : null) as Band | null,
    heat: order.status === "active" ? heatOf(order.karigarDueDate, today, rules) : null,
  }));
}

// --------------------------------------------------------------- master
// Master queries select explicit columns so "My due date" can never leak.

const masterColumns = {
  id: orders.id,
  orderNumber: orders.orderNumber,
  customerName: orders.customerName,
  designNumber: orders.designNumber,
  karigarDueDate: orders.karigarDueDate,
  details: orders.details,
  status: orders.status,
  allowOutOfSequence: orders.allowOutOfSequence,
  masterSeenAt: orders.masterSeenAt,
  masterLastSeenAt: orders.masterLastSeenAt,
  changedForMasterAt: orders.changedForMasterAt,
  movedUpAt: orders.movedUpAt,
  closedAt: orders.closedAt,
  confirmedAt: orders.confirmedAt,
};

export type Badge = "New" | "Updated" | "Moved up";

function badgeFor(o: {
  masterSeenAt: Date | null;
  masterLastSeenAt: Date | null;
  changedForMasterAt: Date | null;
  movedUpAt: Date | null;
}): Badge | null {
  if (!o.masterSeenAt) return "New";
  const seen = o.masterLastSeenAt?.getTime() ?? 0;
  if (o.movedUpAt && o.movedUpAt.getTime() > seen) return "Moved up";
  if (o.changedForMasterAt && o.changedForMasterAt.getTime() > seen) return "Updated";
  return null;
}

function closedCutoff(now: Date) {
  return new Date(now.getTime() - CLOSED_VISIBLE_DAYS * 86_400_000);
}

/** What a master's order card shows besides the title: the items on the order and how many fields are filled in. */
function cardInfo(orderId: number, orderDesign: string | null) {
  const items = listItems(orderId);
  let filled = 0;
  let total = 0;
  for (const it of items) {
    const p = fieldProgress(it.snapshot.fields, it.values, referencePhotos(it.id).map((r) => r.fieldKey ?? ""));
    filled += p.filled;
    total += p.total;
  }
  const designs = orderDesigns(items, orderDesign);
  return { itemLabels: items.map((i) => i.label), fields: { filled, total }, topDesign: designs[0]?.design ?? null, designs };
}

export function masterDashboard(masterId: number, now = new Date()) {
  const rows = db
    .select(masterColumns)
    .from(orders)
    .where(and(mine(masterId), inArray(orders.status, ["active", "completed", "cancelled"])))
    .orderBy(asc(orders.priorityPosition))
    .all();
  const own = masterNumbersOf(masterId); // he sees his own number for each order, not the office's
  for (const r of rows) r.orderNumber = own.get(r.id) ?? r.orderNumber;
  const rules = colourRules();
  const active = rows
    .filter((r) => r.status === "active")
    .map((r) => ({
      ...r,
      badge: badgeFor(r),
      band: colourBand(r.karigarDueDate, now, rules),
      heat: heatOf(r.karigarDueDate, now, rules),
      progress: orderProgress(r.id),
      flags: orderFlags(r.karigarDueDate, lastActivityAt(r.id), now),
      ...cardInfo(r.id, r.designNumber),
      track: cardTrack(r.id),
    }));
  const cutoff = closedCutoff(now).getTime();
  const closed = rows
    .filter((r) => r.status !== "active" && (r.closedAt?.getTime() ?? 0) >= cutoff)
    .sort((a, b) => (b.closedAt?.getTime() ?? 0) - (a.closedAt?.getTime() ?? 0));
  return { active, closed };
}

/** One order for a master. Returns null if it isn't theirs or is hidden. */
export function masterOrder(masterId: number, orderId: number, now = new Date()) {
  const o = db
    .select(masterColumns)
    .from(orders)
    .where(and(eq(orders.id, orderId), mine(masterId)))
    .get();
  if (!o || o.status === "archived") return null;
  if (o.status !== "active" && (o.closedAt?.getTime() ?? 0) < closedCutoff(now).getTime()) return null;
  const canComplete = o.status === "active"; // no waiting for earlier orders: a master can work on any of his orders
  // officeNumber is only for swapping an "Order number" box on his form; it is never shown to him
  return { ...o, orderNumber: numberFor(masterId, o.id, o.orderNumber), officeNumber: o.orderNumber, canComplete, badge: badgeFor(o) };
}

export function markSeen(masterId: number, orderId: number): void {
  const now = new Date();
  const o = db
    .select({ seen: orders.masterSeenAt })
    .from(orders)
    .where(and(eq(orders.id, orderId), mine(masterId)))
    .get();
  if (!o) return;
  db.update(orders)
    .set({ masterSeenAt: o.seen ?? now, masterLastSeenAt: now })
    .where(and(eq(orders.id, orderId), mine(masterId)))
    .run();
}

export type CompleteResult = { ok: true } | { ok: false; reason: "not-found" | "not-active" | "not-shipped" };

/**
 * Master marks an order complete. An order that has items is completed by shipping them, so this only works once
 * every item has been sent (an order with no items has nothing to ship). It never skips approval or shipping.
 */
export function masterComplete(masterId: number, orderId: number): CompleteResult {
  return db.transaction((tx) => {
    const o = tx
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), mine(masterId)))
      .get();
    if (!o) return { ok: false, reason: "not-found" } as const;
    if (o.status !== "active") return { ok: false, reason: "not-active" } as const;

    const items = tx.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.orderId, o.id)).all();
    if (items.length > 0) {
      const sent = new Set(
        tx
          .select({ itemId: shipmentItems.itemId })
          .from(shipmentItems)
          .innerJoin(shipments, eq(shipmentItems.shipmentId, shipments.id))
          .where(and(eq(shipments.status, "submitted"), isNull(shipmentItems.returnedAt)))
          .all()
          .map((r) => r.itemId),
      );
      if (items.some((i) => !sent.has(i.id))) return { ok: false, reason: "not-shipped" } as const;
    }

    const now = new Date();
    tx.update(orders).set({ status: "completed", closedAt: now, updatedAt: now }).where(eq(orders.id, o.id)).run();
    return { ok: true } as const;
  });
}

// ---------------------------------------------------------------- items

export function listItems(orderId: number) {
  return db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).orderBy(asc(orderItems.position)).all();
}

/** Admin adds one more item to an existing order. */
export function addItem(orderId: number, item: NewItem): void {
  db.transaction((tx) => {
    const last = tx.select({ p: max(orderItems.position) }).from(orderItems).where(eq(orderItems.orderId, orderId)).get();
    const itemId = tx
      .insert(orderItems)
      .values({ orderId, ...item, position: (last?.p ?? 0) + 1 })
      .returning({ id: orderItems.id })
      .get().id;
    createStageRows(tx, itemId, item.snapshot.stages ?? []);
    tx.update(orders).set({ changedForMasterAt: new Date(), updatedAt: new Date() }).where(eq(orders.id, orderId)).run();
  });
}

export type RemoveItemResult = { ok: true } | { ok: false; reason: "not-found" | "order-closed" | "shipped" };

/**
 * Admin takes one item off a live customer. Its steps and pictures go with it. An item that is already in a sent
 * shipment cannot be removed. If what is left has all been sent, the customer is complete.
 */
export function removeItem(orderId: number, itemId: number): RemoveItemResult {
  return db.transaction((tx) => {
    const order = tx.select().from(orders).where(eq(orders.id, orderId)).get();
    const item = tx.select().from(orderItems).where(and(eq(orderItems.id, itemId), eq(orderItems.orderId, orderId))).get();
    if (!order || !item) return { ok: false, reason: "not-found" } as const;
    if (order.status !== "active") return { ok: false, reason: "order-closed" } as const;
    const sent = tx
      .select({ id: shipmentItems.itemId })
      .from(shipmentItems)
      .innerJoin(shipments, eq(shipmentItems.shipmentId, shipments.id))
      .where(and(eq(shipmentItems.itemId, itemId), and(eq(shipments.status, "submitted"), isNull(shipmentItems.returnedAt))))
      .get();
    if (sent) return { ok: false, reason: "shipped" } as const;

    tx.delete(shipmentItems).where(eq(shipmentItems.itemId, itemId)).run(); // only an unsent draft can still hold it
    tx.delete(stageEvents).where(eq(stageEvents.itemId, itemId)).run();
    tx.delete(photos).where(eq(photos.itemId, itemId)).run();
    tx.delete(itemStages).where(eq(itemStages.itemId, itemId)).run();
    tx.delete(orderItems).where(eq(orderItems.id, itemId)).run();

    const now = new Date();
    tx.update(orders).set({ changedForMasterAt: now, updatedAt: now }).where(eq(orders.id, orderId)).run();

    const left = tx.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.orderId, orderId)).all();
    if (left.length > 0) {
      const sentIds = new Set(
        tx
          .select({ itemId: shipmentItems.itemId })
          .from(shipmentItems)
          .innerJoin(shipments, eq(shipmentItems.shipmentId, shipments.id))
          .where(and(eq(shipments.status, "submitted"), isNull(shipmentItems.returnedAt)))
          .all()
          .map((r) => r.itemId),
      );
      if (left.every((i) => sentIds.has(i.id))) {
        tx.update(orders).set({ status: "completed", closedAt: now }).where(eq(orders.id, orderId)).run();
      }
    }
    return { ok: true } as const;
  });
}

/**
 * The office moves an item one place up or down on a live customer (swaps with its neighbour). Only the order of the
 * cards changes, so the master is not told. False when the order is closed or the item is already first/last.
 */
export function moveItem(orderId: number, itemId: number, dir: "up" | "down"): boolean {
  return db.transaction((tx) => {
    const order = tx.select({ status: orders.status }).from(orders).where(eq(orders.id, orderId)).get();
    if (!order || order.status !== "active") return false;
    const list = tx
      .select({ id: orderItems.id, position: orderItems.position })
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId))
      .orderBy(asc(orderItems.position), asc(orderItems.id))
      .all();
    const i = list.findIndex((r) => r.id === itemId);
    const j = dir === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= list.length) return false;
    // two items can share a position (older data): renumber the whole order 1..n with the two swapped
    [list[i], list[j]] = [list[j], list[i]];
    list.forEach((r, k) => {
      if (r.position !== k + 1) tx.update(orderItems).set({ position: k + 1 }).where(eq(orderItems.id, r.id)).run();
    });
    return true;
  });
}

/**
 * The office deletes a customer that was never sent to a master, with its items, steps, pictures, PDFs and videos.
 * A sent customer is never deleted (false); neither is one that a shipment points at, or one that is missing.
 */
export async function deleteDraft(id: number): Promise<boolean> {
  const keys = db.transaction((tx) => {
    const o = tx.select({ sentAt: orders.sentAt }).from(orders).where(eq(orders.id, id)).get();
    if (!o || o.sentAt) return null;
    const itemIds = tx.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.orderId, id)).all().map((r) => r.id);
    const shipped =
      tx.select({ id: shipments.id }).from(shipments).where(eq(shipments.orderId, id)).get() ??
      (itemIds.length ? tx.select({ id: shipmentItems.id }).from(shipmentItems).where(inArray(shipmentItems.itemId, itemIds)).get() : undefined);
    if (shipped) return null;

    const files: string[] = [];
    for (const p of tx.select({ f: photos.fileKey, t: photos.thumbKey }).from(photos).where(eq(photos.orderId, id)).all()) files.push(p.f, p.t);
    for (const f of tx.select({ f: orderFiles.fileKey }).from(orderFiles).where(eq(orderFiles.orderId, id)).all()) files.push(f.f);
    for (const v of tx.select({ f: orderVideos.fileKey }).from(orderVideos).where(eq(orderVideos.orderId, id)).all()) files.push(v.f);

    tx.delete(stageEvents).where(eq(stageEvents.orderId, id)).run();
    tx.delete(photos).where(eq(photos.orderId, id)).run();
    if (itemIds.length) tx.delete(itemStages).where(inArray(itemStages.itemId, itemIds)).run();
    tx.delete(orderItems).where(eq(orderItems.orderId, id)).run();
    tx.delete(orderMasters).where(eq(orderMasters.orderId, id)).run();
    tx.delete(orderFiles).where(eq(orderFiles.orderId, id)).run();
    tx.delete(orderVideos).where(eq(orderVideos.orderId, id)).run();
    // contracts the customer signed for this draft go with it (the office was asked first)
    for (const c of tx.select({ k: contracts.signatureKey }).from(contracts).where(eq(contracts.orderId, id)).all()) files.push(c.k);
    tx.delete(contracts).where(eq(contracts.orderId, id)).run();
    tx.delete(orders).where(eq(orders.id, id)).run();
    return files;
  });
  if (!keys) return false;
  // the rows are gone first, so a file that cannot be removed only leaves a stray file, never a broken record
  for (const k of keys) await remove(k);
  return true;
}

/** Items for the master. Only call after masterOrder() confirmed the order is theirs. */
export function masterItems(orderId: number) {
  return listItems(orderId).map((i) => ({ id: i.id, label: i.label, snapshot: i.snapshot, values: i.values, hideDesign: i.hideDesign }));
}

/**
 * The master fills the fields Admin marked "Me and the master" (comments, choices, numbers...).
 * Only those fields can change, and only on his own active orders. Pictures are uploaded separately.
 */
export function masterSaveFields(masterId: number, orderId: number, itemId: number, raw: Record<string, string>): boolean {
  return db.transaction((tx) => {
    const order = tx.select().from(orders).where(and(eq(orders.id, orderId), mine(masterId))).get();
    if (!order || order.status !== "active") return false;
    const item = tx.select().from(orderItems).where(and(eq(orderItems.id, itemId), eq(orderItems.orderId, orderId))).get();
    if (!item) return false;

    const editable = item.snapshot.fields.filter(isTextEditable);
    const cleaned = cleanValues(editable, raw);
    const values = { ...item.values };
    for (const f of editable) {
      if (cleaned[f.key] !== undefined) values[f.key] = cleaned[f.key];
      else delete values[f.key];
    }
    if (JSON.stringify(values) === JSON.stringify(item.values)) return true;
    tx.update(orderItems).set({ values }).where(eq(orderItems.id, itemId)).run();
    tx.update(orders).set({ masterEditedAt: new Date() }).where(eq(orders.id, orderId)).run();
    return true;
  });
}

/** How many orders are in each of the two closed lists (for the tabs). */
export function closedCounts(): { finished: number; archived: number } {
  const count = (statuses: OrderStatus[]) =>
    db.select({ id: orders.id }).from(orders).where(inArray(orders.status, statuses)).all().length;
  return { finished: count(["completed", "cancelled"]), archived: count(["archived"]) };
}

/**
 * Take an order out of the archive, back to the list it came from (completed or cancelled).
 * An order archived before that was written down is worked out: if something was never sent it was cancelled.
 */
export function unarchiveOrder(id: number): "completed" | "cancelled" | null {
  const o = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!o || o.status !== "archived") return null;
  let back = o.archivedFrom;
  if (!back) {
    const items = db.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.orderId, id)).all();
    const sent = new Set(
      db
        .select({ itemId: shipmentItems.itemId })
        .from(shipmentItems)
        .innerJoin(shipments, eq(shipmentItems.shipmentId, shipments.id))
        .where(and(eq(shipments.status, "submitted"), isNull(shipmentItems.returnedAt)))
        .all()
        .map((r) => r.itemId),
    );
    back = items.some((i) => !sent.has(i.id)) ? "cancelled" : "completed";
  }
  const now = new Date();
  db.update(orders).set({ status: back, archivedFrom: null, updatedAt: now, changedForMasterAt: now }).where(eq(orders.id, id)).run();
  return back;
}
