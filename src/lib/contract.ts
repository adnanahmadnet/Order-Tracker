import { and, asc, desc, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { orders, photos } from "@/db/schema";
import { cleanOrderForm, cleanTemplate, DEFAULT_TEMPLATE, type ContractData, type ContractItem, type ContractRow, type ContractTemplate } from "./contract-template";
import { customerPhone } from "./arrived";
import { getDeskCustomer } from "./desk";
import { displayValue, noteKey } from "./items";
import { orderNo } from "./order-no";
import { notePhotos } from "./order-notes";
import { getOrder, listItems } from "./orders";
import { getSetting, setSetting } from "./settings";
import { onContract } from "./slip-fields";
import { pickerGroups } from "./templates";

const KEY = "contract_template";

/** The contract the office set up (the usual one until it saves its own). */
export function contractTemplate(): ContractTemplate {
  const saved = getSetting(KEY);
  if (!saved) return DEFAULT_TEMPLATE;
  try {
    return cleanTemplate(JSON.parse(saved));
  } catch {
    return DEFAULT_TEMPLATE;
  }
}

export function saveContractTemplate(raw: unknown): ContractTemplate {
  const t = cleanTemplate(raw);
  setSetting(KEY, JSON.stringify(t));
  return t;
}

/** "2027-02-14" -> "14 February 2027"; "" for no date. */
function inWords(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/**
 * One customer's contract details: the fields the office left "Show on contract" on that have an answer or a picture,
 * under their headings. The Karigar due date is never part of it (a customer must not see it).
 */
export function buildContract(orderId: number): ContractData | null {
  const order = getOrder(orderId);
  if (!order) return null;
  const desk = order.deskCustomerId ? getDeskCustomer(order.deskCustomerId) : undefined;

  const items: ContractItem[] = listItems(orderId).map((it) => {
    const pics = db
      .select({ id: photos.id, fieldKey: photos.fieldKey, fromDesignId: photos.fromDesignId })
      .from(photos)
      .where(and(eq(photos.itemId, it.id), eq(photos.type, "reference")))
      .orderBy(asc(photos.id))
      .all();
    // pictures copied from a library design have no field: they belong to the Design number box
    const designKey = it.snapshot.fields.find((f) => f.type === "designnumber")?.key;
    const picsOf = (key: string) => pics.filter((p) => p.fieldKey === key || (key === designKey && p.fromDesignId && !p.fieldKey)).map((p) => p.id);

    const rows: ContractRow[] = [];
    let heading: string | null = null; // a heading is written only once something under it is shown
    for (const f of it.snapshot.fields) {
      if (f.type === "heading") {
        heading = f.label;
        continue;
      }
      if (!onContract(f)) continue;
      const value = displayValue(f, it.values[f.key]);
      const photoIds = picsOf(f.key);
      if (!value && photoIds.length === 0) continue;
      if (heading) {
        rows.push({ kind: "heading", label: heading });
        heading = null;
      }
      const note = (it.values[noteKey(f.key)] ?? "").trim();
      rows.push({ kind: "field", label: f.label, value, ...(note ? { note } : {}), photoIds });
    }
    return { id: it.id, label: it.label, kind: it.snapshot.templateName, rows };
  });

  return {
    orderId: order.id,
    orderNumber: orderNo(order.orderNumber, order.createdAt),
    customerName: order.customerName,
    email: desk?.email ?? "",
    phone: customerPhone(order),
    eventDate: inWords(order.eventDate),
    deliveryDate: inWords(order.myDueDate),
    notes: order.details.trim(),
    notePhotoIds: notePhotos(orderId).map((p) => p.id),
    items,
    form: cleanOrderForm(order.orderForm),
    // every item type the shop makes, once each, in the order of the Items page
    catalog: [...new Set(pickerGroups().flatMap((g) => g.items.map((i) => i.name)))],
  };
}

/**
 * The customer the contract shows when the office has not chosen one: the draft saved last; with no draft, the active
 * customer saved last. Null when there is no customer at all.
 */
export function latestContractOrderId(): number | null {
  const draft = db.select({ id: orders.id }).from(orders).where(and(isNull(orders.sentAt), ne(orders.status, "archived"))).orderBy(desc(orders.updatedAt), desc(orders.id)).get();
  if (draft) return draft.id;
  return db.select({ id: orders.id }).from(orders).where(eq(orders.status, "active")).orderBy(desc(orders.updatedAt), desc(orders.id)).get()?.id ?? null;
}
