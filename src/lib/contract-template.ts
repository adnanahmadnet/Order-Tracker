// The contract the customer reviews and signs: what the office set up, and the shape of one customer's contract.
// Plain data only (no database), so the template page in the browser can use it for its live preview.

/**
 * What the office types for each customer's Order Form, as on the paper form the shop used: [key, name, example].
 * Kept on the customer (orders.order_form). The customer sees them on the contract; a master never does.
 */
export const ORDER_FORM_FIELDS = [
  ["deliveryRange", "Delivery date range", "Dec 1st - Dec 5th"],
  ["deposit", "Deposit", "50%"],
  ["address", "Mailing address", ""],
  ["city", "City", ""],
  ["state", "State", ""],
  ["eventType", "Event type", "Wedding"],
  ["price", "Price", "395 + 125"],
] as const;
export type OrderFormKey = (typeof ORDER_FORM_FIELDS)[number][0];
export type OrderFormDetails = Partial<Record<OrderFormKey, string>>;

/** What was typed for the Order Form, tidied; empty boxes are left out. */
export function cleanOrderForm(raw: unknown): OrderFormDetails {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: OrderFormDetails = {};
  for (const [k] of ORDER_FORM_FIELDS) {
    const v = String(o[k] ?? "").trim().replace(/\s+/g, " ").slice(0, 200);
    if (v) out[k] = v;
  }
  return out;
}

/** The parts of the Order Form the office can show or hide. */
export const CONTRACT_DETAILS = [
  ["orderNumber", "Order number"],
  ["contact", "Tel no and email"],
  ["address", "Mailing address, city and state"],
  ["eventDate", "Event date"],
  ["eventType", "Event type"],
  ["deliveryRange", "Delivery date range"],
  ["deliveryDate", "Delivery date (My due date)"],
  ["deposit", "Deposit"],
  ["itemList", "Custom order items (every item, ticked if ordered)"],
  ["price", "Price"],
  ["notes", "Notes"],
  ["pictures", "Pictures"],
] as const;
export type ContractDetail = (typeof CONTRACT_DETAILS)[number][0];

export type ContractTemplate = {
  title: string;
  intro: string; // shown under the title, before the details
  terms: string; // shown after the items, before the signature
  confirmText: string; // the sentence the customer agrees to when signing
  show: Record<ContractDetail, boolean>;
};

export const DEFAULT_TEMPLATE: ContractTemplate = {
  title: "Order Form",
  intro: "",
  terms: "",
  confirmText: "I confirm that these details are correct.",
  // the delivery date and the office's notes are shown only if the office switches them on
  show: { orderNumber: true, contact: true, address: true, eventDate: true, eventType: true, deliveryRange: true, deliveryDate: false, deposit: true, itemList: true, price: true, notes: false, pictures: true },
};

const text = (v: unknown, max: number) =>
  String(v ?? "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, max);

/** What the template page sent, made safe. A missing title or confirm sentence falls back to the usual one. */
export function cleanTemplate(raw: unknown): ContractTemplate {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof ContractTemplate, unknown>>;
  const show = (o.show && typeof o.show === "object" ? o.show : {}) as Record<string, unknown>;
  return {
    title: text(o.title, 80) || DEFAULT_TEMPLATE.title,
    intro: text(o.intro, 1000),
    terms: text(o.terms, 6000),
    confirmText: text(o.confirmText, 300) || DEFAULT_TEMPLATE.confirmText,
    show: Object.fromEntries(CONTRACT_DETAILS.map(([k]) => [k, typeof show[k] === "boolean" ? (show[k] as boolean) : DEFAULT_TEMPLATE.show[k]])) as Record<ContractDetail, boolean>,
  };
}

export type ContractRow =
  | { kind: "heading"; label: string }
  | { kind: "field"; label: string; value: string; note?: string; photoIds: number[] };

export type ContractItem = { id: number; label: string; kind?: string; rows: ContractRow[] }; // kind = the item type ("Sherwani")

/** One customer's details for the contract. Everything the office MAY show is here; the template decides what is drawn. */
export type ContractData = {
  orderId: number;
  orderNumber: string; // as the office writes it: "#12"
  customerName: string;
  email: string;
  phone: string;
  eventDate: string; // in words, "" when not set
  deliveryDate: string; // My due date in words: the date promised to the customer (never the Karigar due date)
  notes: string;
  notePhotoIds: number[];
  items: ContractItem[];
  form?: OrderFormDetails; // what the office typed for the Order Form
  catalog?: string[]; // every item type the shop makes, for the ticked list
};

/** Shown on the template page while there is no customer yet. */
export const SAMPLE_CONTRACT: ContractData = {
  orderId: 0,
  orderNumber: "#12",
  customerName: "Sample Customer",
  email: "sample@example.com",
  phone: "+1 555 010 2000",
  eventDate: "14 February 2027",
  deliveryDate: "1 February 2027",
  notes: "A sample note from the office.",
  notePhotoIds: [],
  form: { deliveryRange: "Dec 1st - Dec 5th", deposit: "50%", address: "12 Sample Street", city: "Houston", state: "TX", eventType: "Wedding", price: "395" },
  catalog: ["Sherwani", "Jodhpuri", "Vest", "Kurta", "Pants", "Shoes"],
  items: [
    {
      id: 0,
      label: "Sherwani",
      kind: "Sherwani",
      rows: [
        { kind: "field", label: "Design number", value: "NS-1042", photoIds: [] },
        { kind: "field", label: "Colour", value: "Maroon", photoIds: [] },
        { kind: "heading", label: "Measurements" },
        { kind: "field", label: "Chest", value: "40 inch", photoIds: [] },
        { kind: "field", label: "Length", value: "42 inch", note: "Add 1 inch", photoIds: [] },
        { kind: "field", label: "Sleeve", value: "25 inch", photoIds: [] },
      ],
    },
  ],
};

/**
 * The ordered items with the rows that show: without pictures, a row that only had pictures has nothing left, and a
 * heading may be left with nothing under it. Shared by the on-screen form and the PDF.
 */
export function shownItems(t: ContractTemplate, d: ContractData): ContractItem[] {
  return d.items
    .map((it) => ({
      ...it,
      rows: it.rows
        .filter((r) => r.kind === "heading" || r.value || (t.show.pictures && r.photoIds.length > 0))
        .filter((r, i, all) => r.kind !== "heading" || all[i + 1]?.kind === "field"),
    }))
    .filter((it) => it.rows.length > 0);
}

/** "Custom Order Items": every item type the shop makes, with how many this customer ordered (0 = not ticked). */
export function tickedKinds(d: ContractData): { name: string; count: number }[] {
  const ordered = new Map<string, number>();
  for (const it of d.items) ordered.set(it.kind || it.label, (ordered.get(it.kind || it.label) ?? 0) + 1);
  return [...new Set([...(d.catalog ?? []), ...ordered.keys()])].map((name) => ({ name, count: ordered.get(name) ?? 0 }));
}

/**
 * Only what the customer can actually see on the contract: details the template hides are left out. Used to tell whether
 * a contract changed since it was signed, so editing something hidden (the office's notes, say) does not count.
 */
export function visibleContract(t: ContractTemplate, d: ContractData) {
  const pics = (ids: number[]) => (t.show.pictures ? ids : []);
  return {
    template: t,
    customerName: d.customerName,
    orderNumber: t.show.orderNumber ? d.orderNumber : "",
    email: t.show.contact ? d.email : "",
    phone: t.show.contact ? d.phone : "",
    eventDate: t.show.eventDate ? d.eventDate : "",
    form: Object.fromEntries(
      ORDER_FORM_FIELDS.map(([k]) => [k, (k === "city" || k === "state" ? t.show.address : t.show[k]) ? (d.form?.[k] ?? "") : ""]),
    ),
    catalog: t.show.itemList ? (d.catalog ?? []) : [],
    deliveryDate: t.show.deliveryDate ? d.deliveryDate : "",
    notes: t.show.notes ? d.notes : "",
    notePhotoIds: t.show.notes ? pics(d.notePhotoIds) : [],
    items: d.items.map((it) => ({ label: it.label, kind: it.kind ?? "", rows: it.rows.map((r) => (r.kind === "field" ? { ...r, photoIds: pics(r.photoIds) } : r)) })),
  };
}
