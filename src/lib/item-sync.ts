import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { itemStages, orderItems, orders, templates, type ItemSnapshot } from "@/db/schema";
import { templateForItem } from "./templates";
import { withAutoValues } from "./items";
import { withoutSlip } from "./slip-fields";

/**
 * An order keeps its own copy of its category's form and steps, so editing the category never changes it.
 * This tells whether the category has changed since the item was added (fields or steps differ).
 */
export function categoryDiffers(item: { templateId: number | null; snapshot: ItemSnapshot }): boolean {
  if (!item.templateId) return false;
  const tpl = templateForItem(item.templateId);
  if (!tpl) return false;
  // the "On tailor slip" switches only change the printout, so they do not count as a change for the master
  return JSON.stringify([withoutSlip(item.snapshot.fields), item.snapshot.stages ?? []]) !== JSON.stringify([withoutSlip(tpl.snapshot.fields), tpl.snapshot.stages]);
}

export type RefreshResult = "ok" | "no-category" | "closed" | "not-found";

/**
 * Copy the category's current form and steps into one item. Everything already filled in stays (values are
 * kept by field key), finished steps stay finished, new steps are added after them, removed steps go.
 * Exactly the first unfinished step is open, so the order moves on from where it was.
 */
export function refreshItemFromCategory(itemId: number): RefreshResult {
  return db.transaction((tx) => {
    const item = tx.select().from(orderItems).where(eq(orderItems.id, itemId)).get();
    if (!item) return "not-found";
    const order = tx.select().from(orders).where(eq(orders.id, item.orderId)).get();
    if (!order || order.status !== "active") return "closed";
    if (!item.templateId) return "no-category";
    const tpl = templateForItem(item.templateId);
    if (!tpl) return "no-category";

    // asked for by hand ("Update from the item"), so it follows its form again
    tx.update(orderItems).set({ keepForm: false, snapshot: tpl.snapshot, values: withAutoValues(tpl.snapshot.fields, item.values, order) }).where(eq(orderItems.id, itemId)).run();

    const defs = tpl.snapshot.stages;
    const rows = tx.select().from(itemStages).where(eq(itemStages.itemId, itemId)).orderBy(asc(itemStages.position)).all();
    for (const r of rows) {
      if (!defs.some((d) => d.key === r.stageKey)) tx.delete(itemStages).where(eq(itemStages.id, r.id)).run();
    }
    defs.forEach((d, i) => {
      const existing = rows.find((r) => r.stageKey === d.key);
      if (existing) tx.update(itemStages).set({ position: i + 1 }).where(eq(itemStages.id, existing.id)).run();
      else tx.insert(itemStages).values({ itemId, stageKey: d.key, position: i + 1, status: "locked" }).run();
    });

    const now = tx.select().from(itemStages).where(eq(itemStages.itemId, itemId)).orderBy(asc(itemStages.position)).all();
    let opened = false;
    for (const r of now) {
      if (r.status === "done") continue;
      const status = opened ? "locked" : "open";
      opened = true;
      if (r.status !== status) tx.update(itemStages).set({ status, ...(status === "open" ? { startedAt: new Date() } : {}) }).where(and(eq(itemStages.id, r.id))).run();
    }

    const at = new Date();
    tx.update(orders).set({ updatedAt: at, changedForMasterAt: at }).where(eq(orders.id, order.id)).run();
    return "ok";
  });
}

/**
 * Bring the items of ACTIVE customers up to date with their item's current form and steps, so nobody has to press
 * "Update from the item". Only items that really differ are touched; what is filled in stays, finished steps stay
 * finished, and the master sees the customer as updated. Finished, cancelled and archived customers are left alone.
 * `templateId` limits it to one item type, `orderId` to one customer. Returns how many items were updated.
 */
/**
 * The item type (or its group) was renamed: give the customer's copy the new name, path and colour, and rename the
 * item on the order when it still carries the old name ("Bottoms", "Bottoms 2"). A name the office typed itself stays.
 * Nothing else is touched, and the master is not marked Updated (there is nothing new to do).
 */
function followName(item: typeof orderItems.$inferSelect, tpl: { snapshot: ItemSnapshot }): void {
  const old = item.snapshot;
  const now = tpl.snapshot;
  if (old.templateName === now.templateName && old.path === now.path && old.colour === now.colour) return;
  let label = item.label;
  if (old.templateName !== now.templateName) {
    if (label === old.templateName) label = now.templateName;
    else if (label.startsWith(old.templateName + " ") && /^\d+$/.test(label.slice(old.templateName.length + 1))) label = now.templateName + label.slice(old.templateName.length);
  }
  item.snapshot = { ...old, templateName: now.templateName, path: now.path, colour: now.colour };
  item.label = label;
  db.update(orderItems).set({ snapshot: item.snapshot, label }).where(eq(orderItems.id, item.id)).run();
}

type Only = { templateId?: number; orderId?: number; workflowId?: number };

/** The items of ACTIVE customers (optionally of one item type, one customer, or the item types using one set of steps). */
function activeItems(only: Only) {
  const tplIds = only.workflowId ? new Set(db.select({ id: templates.id }).from(templates).where(eq(templates.workflowId, only.workflowId)).all().map((t) => t.id)) : null;
  return db
    .select({ item: orderItems })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(and(eq(orders.status, "active"), only.templateId ? eq(orderItems.templateId, only.templateId) : undefined, only.orderId ? eq(orderItems.orderId, only.orderId) : undefined))
    .all()
    .map((r) => r.item)
    .filter((item) => !tplIds || (item.templateId !== null && tplIds.has(item.templateId)));
}

/** Is the customer's copy different from the item type in any way (form, steps, printed slips, name, group, colour)? */
function differsAtAll(item: typeof orderItems.$inferSelect): boolean {
  const tpl = item.templateId ? templateForItem(item.templateId) : null;
  if (!tpl) return false;
  const flat = (x: ItemSnapshot) => JSON.stringify([x.templateName, x.path, x.colour, x.fields, x.stages ?? [], x.print ?? null]);
  return flat(item.snapshot) !== flat(tpl.snapshot);
}

/** How many items of customers in progress follow their item type (were not told to keep their own form). */
export function followingCount(only: Only = {}): number {
  return activeItems(only).filter((item) => !item.keepForm && item.templateId !== null).length;
}

/**
 * The office answered "No, keep them as they are" to a form change: every item of a customer in progress that would
 * have been changed keeps its own copy from now on. It no longer follows the form by itself; "Update from the item" on
 * the customer's page brings one up to date by hand. Returns how many were kept.
 */
export function keepActiveItems(only: Only = {}): number {
  let n = 0;
  for (const item of activeItems(only)) {
    if (item.keepForm || !differsAtAll(item)) continue;
    db.update(orderItems).set({ keepForm: true }).where(eq(orderItems.id, item.id)).run();
    n++;
  }
  return n;
}

export function syncActiveItems(only: Only = {}): number {
  let n = 0;
  for (const item of activeItems(only)) {
    if (item.keepForm) {
      // kept as it was on purpose; once the form is the same again (the change was undone) it simply follows again
      if (!differsAtAll(item)) db.update(orderItems).set({ keepForm: false }).where(eq(orderItems.id, item.id)).run();
      continue;
    }
    const named = item.templateId ? templateForItem(item.templateId) : null;
    if (named) followName(item, named);
    if (categoryDiffers(item)) {
      if (refreshItemFromCategory(item.id) === "ok") n++;
    } else if (item.templateId) {
      // only the printed slips changed (the layout, or which fields are on the tailor slip): copy that quietly (the
      // master has nothing new to look at)
      const tpl = templateForItem(item.templateId);
      const printDiffers = tpl && JSON.stringify(item.snapshot.print ?? null) !== JSON.stringify(tpl.snapshot.print ?? null);
      const slipDiffers = tpl && JSON.stringify(item.snapshot.fields) !== JSON.stringify(tpl.snapshot.fields);
      if (tpl && (printDiffers || slipDiffers)) {
        const { print, ...rest } = item.snapshot;
        void print;
        db.update(orderItems)
          .set({ snapshot: { ...rest, fields: tpl.snapshot.fields, ...(tpl.snapshot.print ? { print: tpl.snapshot.print } : {}) } })
          .where(eq(orderItems.id, item.id))
          .run();
      }
    }
  }
  return n;
}
