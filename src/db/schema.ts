import { sqliteTable, text, integer, primaryKey, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { CustomerBody } from "@/lib/body-measure";

const ts = (name: string) => integer(name, { mode: "timestamp_ms" });

export const masters = sqliteTable("masters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  // long random string used in the personal URL
  token: text("token").notNull().unique(),
  // hashed personal code (numbers and letters)
  pinHash: text("pin_hash").notNull(),
  // value stored in the master's cookie after a correct PIN; rotated on re-issue / PIN change
  sessionSecret: text("session_secret").notNull(),
  whatsappNumber: text("whatsapp_number"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: ts("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

export const ORDER_STATUSES = ["active", "completed", "cancelled", "archived"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // the office's number: 1, 2, 3... and it starts again at 1 each New Year, so it is NOT unique (the id is)
  orderNumber: integer("order_number").notNull(),
  customerName: text("customer_name").notNull(), // not unique
  // each order has its own Design Number (kept in capitals, never used twice). Older orders may not have one yet.
  designNumber: text("design_number"),
  // an accessory or other single item ordered on its own is linked to the Design Number of its main Sherwani or Bridal
  linkedDesignNumber: text("linked_design_number"),
  myDueDate: text("my_due_date").notNull(), // YYYY-MM-DD, admin only
  karigarDueDate: text("karigar_due_date").notNull(), // YYYY-MM-DD
  eventDate: text("event_date"), // YYYY-MM-DD, the customer's event (wedding...); optional, admin only like myDueDate
  masterId: integer("master_id")
    .notNull()
    .references(() => masters.id),
  // one global sequence; lower = more urgent; only Admin changes it
  priorityPosition: integer("priority_position").notNull(),
  details: text("details").notNull().default(""),
  status: text("status", { enum: ORDER_STATUSES }).notNull().default("active"),
  // Admin override: master may complete this order before earlier ones
  allowOutOfSequence: integer("allow_out_of_sequence", { mode: "boolean" })
    .notNull()
    .default(false),
  masterSeenAt: ts("master_seen_at"),
  masterLastSeenAt: ts("master_last_seen_at"),
  changedForMasterAt: ts("changed_for_master_at"),
  movedUpAt: ts("moved_up_at"),
  closedAt: ts("closed_at"), // when completed / cancelled
  // when the office pressed "Send to master". Empty = a draft: only the office can see it, the master cannot.
  sentAt: ts("sent_at"),
  // what the order was before it was archived, so it can come back out of the archive as the same thing
  archivedFrom: text("archived_from", { enum: ["completed", "cancelled"] }),
  // the master pressed "I have seen this order" (the first step, Order received)
  confirmedAt: ts("confirmed_at"),
  confirmedBy: integer("confirmed_by"),
  masterEditedAt: ts("master_edited_at"), // last time the master changed a field he is allowed to edit
  // the front desk sign-in this customer was started from (name, email, phone, permission to contact); office only, never on a master screen
  deskCustomerId: integer("desk_customer_id"),
  // the customer's phone as the office typed it ("+17135550123"); empty = the one from the front desk sign-in. Office only
  customerPhone: text("customer_phone"),
  // what the office types for the customer's Order Form (the contract): delivery date range, deposit, mailing address,
  // city, state, event type, price. Office and customer only, never on a master screen
  orderForm: text("order_form", { mode: "json" }).$type<Record<string, string>>(),
  // the customer's body measurements the office filled in (name, value, note); office only, never on a master screen
  body: text("body", { mode: "json" }).$type<CustomerBody | null>(),
  createdAt: ts("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: ts("updated_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

// An order can have several masters. orders.master_id stays as the first (main) one; this lists every master of the order.
export const orderMasters = sqliteTable(
  "order_masters",
  {
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id),
    masterId: integer("master_id")
      .notNull()
      .references(() => masters.id),
  },
  (t) => [primaryKey({ columns: [t.orderId, t.masterId] })],
);

/**
 * A master's own number for an order: 1, 2, 3... in the order the orders were sent to him. It never changes and is
 * never used again, so he and the office can always say "your order 7". The office keeps orders.order_number.
 */
export const masterNumbers = sqliteTable(
  "master_numbers",
  {
    masterId: integer("master_id")
      .notNull()
      .references(() => masters.id),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id),
    number: integer("number").notNull(),
  },
  (t) => [primaryKey({ columns: [t.masterId, t.orderId] }), uniqueIndex("master_numbers_master_number").on(t.masterId, t.number)],
);

// ---------------------------------------------------------------- Phase 2

// Field types the Admin can put on a category form.
export const FIELD_TYPES = [
  "text", // short text
  "longtext", // comments / long answer
  "number",
  "phone",
  "date",
  "time",
  "select", // dropdown list
  "radio", // choose one (buttons)
  "checkboxes", // choose many
  "yesno",
  "color", // a HEX color code, like #1F69D1
  "picture", // photo upload
  "heading", // not an input: a bold heading
  "note", // not an input: a plain line of text / instruction
  "customername", // not an input: the customer's name, filled in from the order
  "deliverydate", // not an input: the Karigar due date, filled in from the order (never My due date)
  "ordernumber", // starts with the order number
  "designnumber", // starts with the order's design number
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

// none: no work image; optional: the master may add images; upload: at least one image must be added (no approval);
// required: an image the office must approve.
export const PHOTO_RULES = ["required", "upload", "optional", "none"] as const;
export type PhotoRule = (typeof PHOTO_RULES)[number];

export type StageDef = {
  key: string;
  label: string;
  photo: PhotoRule; // is a photo needed before the stage can be completed?
  days?: number; // how many days the step should take once it has started (empty = no target)
  requiresFields?: string[]; // keys of form fields that must be filled in before the stage can be completed
};

export type FieldDef = {
  key: string; // stable id, never changes after creation
  label: string;
  type: FieldType;
  required: boolean;
  unit?: string; // free text, e.g. "inch" or "cm" (number fields)
  options?: string[]; // choices for select / radio / checkboxes
  masterCanEdit?: boolean; // the master may fill or change this field (comments, pictures...)
  short?: string; // a short name (Ch for Chest) used on the tailor slip at the bottom of the printed page
  perRow?: number; // a heading only: how many boxes go in one row of the printed measurements (empty = 4)
  newRow?: boolean; // a text or number box: it starts a new row in the printed measurements
  pictures?: boolean; // text and long text only: the office can add pictures right under this field (for example Embroidery details)
  slip?: boolean; // "On tailor slip": true = printed on it, false = never; missing = only when it is under a Measurements heading
  contract?: boolean; // "Show on contract": false = left off the contract the customer reviews; missing = shown
  check?: boolean; // "Check when it arrives": true = the receiving employee checks this box against what arrived; missing = not checked
};

// Two levels: main (parentId null) > sub. Templates hang off sub-categories.
export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  parentId: integer("parent_id"),
  name: text("name").notNull(),
  colour: text("colour").notNull().default("#64748b"),
  // the order Admin chose by dragging (0 = never moved, then by name)
  position: integer("position").notNull().default(0),
  createdAt: ts("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

// A reusable, named workflow: the steps a kind of item goes through (for example Embroidery, Stitching, Final check).
// Item types can use one; editing a workflow updates every item type that uses it (for new customers).
export const workflows = sqliteTable("workflows", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  stages: text("stages", { mode: "json" }).$type<StageDef[]>().notNull().default([]),
  updatedAt: ts("updated_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

export const templates = sqliteTable("templates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  categoryId: integer("category_id").notNull().unique(), // the sub-category
  fields: text("fields", { mode: "json" }).$type<FieldDef[]>().notNull(),
  stages: text("stages", { mode: "json" }).$type<StageDef[]>().notNull().default([]),
  version: integer("version").notNull().default(1),
  // item types with the same print group name share one printed page (e.g. "Pagri + Shoes")
  printGroup: text("print_group"),
  // the workflow this item type uses (its steps are the workflow's); null = its own custom steps
  workflowId: integer("workflow_id"),
  // which slips are printed for this item type and how the karigar paper is laid out (null = the tailor slip only)
  printLayout: text("print_layout", { mode: "json" }).$type<PrintLayout>(),
  // what kind of boutique product this is (a key of the catalog in boutique-catalog.ts); null = guessed from the name, "none" = not compared
  kind: text("kind"),
  updatedAt: ts("updated_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

// Which cut-off slip(s) the printed order has for an item, chosen in the item builder.
// tailor: the tailor's sheet (names, values on a line, notes); karigar: the small paper the karigar's measurements are
// copied onto by hand (short names in rows, laid out by the office); both; none.
export const SLIP_STYLES = ["tailor", "karigar", "both", "none"] as const;
export type SlipStyle = (typeof SLIP_STYLES)[number];
export type PrintLayout = {
  slip: SlipStyle;
  karigarRows?: string[][]; // field keys, one list per printed row of the karigar paper (empty = the measurements in form order)
  slipShow?: SlipShow; // extra details in the tailor slip's header line (missing = none)
};
// The tailor slip header can also show the design number, the item's colour, and "1 of 2" when an order has the same item twice.
export type SlipShow = { design?: boolean; colour?: boolean; count?: boolean };

export type ItemSnapshot = {
  templateName: string; // e.g. "Sherwani"
  path: string; // e.g. "Men > Sherwani"
  colour: string;
  version: number;
  fields: FieldDef[];
  stages?: StageDef[]; // missing on items created before stages existed
  print?: PrintLayout; // which slips to print and how the karigar paper is laid out (missing = the tailor slip only)
};

// One garment/accessory in an order. Keeps a snapshot of the template, so later
// template edits never change existing orders. No FK on template_id on purpose:
// deleting a template must not touch old orders.
export const orderItems = sqliteTable("order_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  templateId: integer("template_id"),
  label: text("label").notNull(), // "Sherwani 1"
  snapshot: text("snapshot", { mode: "json" }).$type<ItemSnapshot>().notNull(),
  values: text("values", { mode: "json" }).$type<Record<string, string>>().notNull(),
  position: integer("position").notNull(),
  // set when the office sends the item back for a remake: step photos from before this time no longer count
  remadeAt: ts("remade_at"),
  // the design from the library this item was made from (its pictures were copied onto the item)
  designId: integer("design_id"),
  // the office switched this item's design number off on the Customers list
  hideDesign: integer("hide_design", { mode: "boolean" }).notNull().default(false),
  // the office received the sent item at the shop and checked it / opened the WhatsApp message that tells the customer
  arrivedAt: ts("arrived_at"),
  customerToldAt: ts("customer_told_at"),
  // the office said "keep this order as it is" when the item form changed: it no longer follows the form by itself
  keepForm: integer("keep_form", { mode: "boolean" }).notNull().default(false),
});

// ---------------------------------------------------------------- Phase 3

export const STAGE_STATUSES = ["locked", "open", "done"] as const;
export type StageStatus = (typeof STAGE_STATUSES)[number];

// Progress of one stage of one order item.
export const itemStages = sqliteTable("item_stages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  itemId: integer("item_id")
    .notNull()
    .references(() => orderItems.id),
  stageKey: text("stage_key").notNull(),
  position: integer("position").notNull(),
  status: text("status", { enum: STAGE_STATUSES }).notNull().default("locked"),
  completedAt: ts("completed_at"),
  completedBy: text("completed_by", { enum: ["master", "admin"] }),
  // when the step became the one being worked on (the previous step finished); the expected days count from here
  startedAt: ts("started_at"),
  // what the office wants done at this step, for this customer's item (the master sees it on the step)
  instruction: text("instruction"),
});

export const PHOTO_STATUSES = ["pending", "approved", "rejected"] as const;
export type PhotoStatus = (typeof PHOTO_STATUSES)[number];

export const photos = sqliteTable("photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  itemId: integer("item_id").references(() => orderItems.id),
  stageKey: text("stage_key"), // for stage photos
  fieldKey: text("field_key"), // for reference pictures (a picture field)
  fromDesignId: integer("from_design_id"), // set when the picture was copied from a design of the library
  type: text("type", { enum: ["reference", "stage", "bill", "package"] }).notNull(),
  fileKey: text("file_key").notNull(),
  thumbKey: text("thumb_key").notNull(),
  bytes: integer("bytes").notNull(),
  uploadedBy: text("uploaded_by", { enum: ["admin", "master"] }).notNull(),
  status: text("status", { enum: PHOTO_STATUSES }).notNull().default("pending"),
  comment: text("comment"), // Admin's note on approve / reject
  uploadedAt: ts("uploaded_at")
    .notNull()
    .$defaultFn(() => new Date()),
  reviewedAt: ts("reviewed_at"),
});

// Videos attached to an order (for example the customer's reference video). Kept apart from the PDFs: a video never counts as "an order PDF is attached".
export const orderVideos = sqliteTable("order_videos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  name: text("name").notNull(),
  fileKey: text("file_key").notNull(),
  bytes: integer("bytes").notNull(),
  mime: text("mime").notNull(), // video/mp4, video/quicktime or video/webm
  uploadedAt: ts("uploaded_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

// PDF files attached to an order (for example the customer's own order form), so the details need not be typed in.
export const orderFiles = sqliteTable("order_files", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  name: text("name").notNull(),
  fileKey: text("file_key").notNull(),
  bytes: integer("bytes").notNull(),
  uploadedAt: ts("uploaded_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

// ---------------------------------------------------------------- Phase 5

export const SHIPMENT_STATUSES = ["draft", "submitted"] as const;

// One drop-off to the shipping company. One bill (photo) can cover many items.
export const shipments = sqliteTable("shipments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  masterId: integer("master_id")
    .notNull()
    .references(() => masters.id),
  status: text("status", { enum: SHIPMENT_STATUSES }).notNull().default("draft"),
  billPhotoId: integer("bill_photo_id"), // optional (was required to submit until 16 Nov 2026)
  packagePhotoId: integer("package_photo_id"), // optional photo of the packed items
  submittedAt: ts("submitted_at"),
  adminSeenAt: ts("admin_seen_at"), // null = Admin has not looked at it yet (drives the badge)
  createdAt: ts("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

export const shipmentItems = sqliteTable("shipment_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  shipmentId: integer("shipment_id")
    .notNull()
    .references(() => shipments.id),
  itemId: integer("item_id")
    .notNull()
    .references(() => orderItems.id),
  checked: integer("checked", { mode: "boolean" }).notNull().default(false), // master confirmed it is physically there
  returnedAt: ts("returned_at"), // the item came back wrong and is being remade: this line no longer counts as sent
});

// ---------------------------------------------------------------- production history

export const EVENT_KINDS = ["confirmed", "done", "note", "instruction", "image", "shipped", "remade", "reopened"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

// The history of an order: who did what and when. Never edited or deleted.
// confirmed: the master saw the order. done: a step was finished. note: a note or comment on a step.
// instruction: the office's instruction for a step. image: work image(s) added to a step. shipped: an item was sent.
export const stageEvents = sqliteTable("stage_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  itemId: integer("item_id").references(() => orderItems.id), // null for the whole order (confirmed)
  stageKey: text("stage_key"), // null when it is not about one step
  kind: text("kind", { enum: EVENT_KINDS }).notNull(),
  by: text("by", { enum: ["master", "admin"] }).notNull(),
  masterId: integer("master_id"),
  text: text("text"),
  createdAt: ts("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

// Small settings the office sets once (key / value text), for example the office WhatsApp number masters send questions to.
/**
 * A walk-in customer who filled in the Front desk page on the counter tablet: contact details and whether we may
 * contact them. Office only: nothing of this ever reaches a master screen, printout or message.
 */
export const deskCustomers = sqliteTable("desk_customers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  // permission to contact: what they answered, and the exact sentence that was on the screen when they did
  consent: integer("consent", { mode: "boolean" }).notNull().default(false),
  consentText: text("consent_text").notNull().default(""),
  // the POS (SalesPlay): the customer's id there once found or created, when we last sent, the last problem (empty =
  // none), and their store credit as the POS gave it (read only)
  posId: text("pos_id"),
  posSyncedAt: ts("pos_synced_at"),
  posError: text("pos_error"),
  posPoints: text("pos_points"),
  createdAt: ts("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

/**
 * A consultation sent by the shop's studio app (another program, on a small computer in the shop): what the customer
 * and the consultant chose there. It belongs to a front desk sign-in (found by phone number). Office only: nothing
 * here reaches a master. `externalId` is the studio's own id of the consultation, so a second send changes the same
 * row instead of making another.
 */
export const studioConsultations = sqliteTable(
  "studio_consultations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    deskCustomerId: integer("desk_customer_id")
      .notNull()
      .references(() => deskCustomers.id),
    externalId: text("external_id").notNull(),
    ref: text("ref").notNull().default(""), // the studio's reference code, e.g. M-1042
    dept: text("dept").notNull().default(""), // "men" | "women" | ""
    visit: integer("visit").notNull().default(1),
    consultant: text("consultant").notNull().default(""),
    eventDate: text("event_date").notNull().default(""), // YYYY-MM-DD
    deadline: text("deadline").notNull().default(""), // the studio's "order date deadline", as it wrote it
    eventRole: text("event_role", { mode: "json" }).$type<string[]>().notNull().default([]),
    silhouette: text("silhouette", { mode: "json" }).$type<string[]>().notNull().default([]),
    palette: text("palette", { mode: "json" }).$type<string[]>().notNull().default([]),
    craft: text("craft", { mode: "json" }).$type<string[]>().notNull().default([]),
    notes: text("notes").notNull().default(""),
    createdAt: ts("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: ts("updated_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("studio_consultations_external").on(t.externalId)],
);

/** A reference photo of a studio consultation. Office only. */
export const studioPhotos = sqliteTable("studio_photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  consultationId: integer("consultation_id")
    .notNull()
    .references(() => studioConsultations.id),
  fileKey: text("file_key").notNull(),
  thumbKey: text("thumb_key").notNull(),
  bytes: integer("bytes").notNull(),
  createdAt: ts("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

/**
 * A contract a customer signed on the review page: a frozen copy of exactly what was on the screen (the template and
 * the customer's details at that moment) and the signature picture. Later edits of the customer never change it.
 */
export const contracts = sqliteTable("contracts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  // { template, data } as drawn when it was signed (see src/lib/contract-template.ts)
  snapshot: text("snapshot", { mode: "json" }).$type<{ template: unknown; data: unknown }>().notNull(),
  hash: text("hash").notNull(), // of the snapshot: tells whether the customer's contract changed since
  signatureKey: text("signature_key").notNull(), // the signature PNG in the uploads folder
  signedAt: ts("signed_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// The office's library of designs ("Product" page, called Design Category until 4 Dec 2026): a name, the item type it is for, and its pictures.
// Choosing a design on a customer copies its pictures onto that item, so changing a design later never changes old customers.
export const designs = sqliteTable("designs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  templateId: integer("template_id"), // the item type (Sherwani...), empty = any item
  notes: text("notes").notNull().default(""),
  section: text("section").notNull().default("men"), // "men" or "women" (Product tabs, 4 Dec 2026)
  price: text("price").notNull().default(""), // reference price, office only, as typed ("Rs 45,000")
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: ts("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

export const designPhotos = sqliteTable("design_photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  designId: integer("design_id")
    .notNull()
    .references(() => designs.id),
  fileKey: text("file_key").notNull(),
  thumbKey: text("thumb_key").notNull(),
  bytes: integer("bytes").notNull(),
});

// The master's languages (Urdu, Bengali) for text the office typed (item field names, notes, step names...), kept so each text is
// translated once per language. The words that are fixed in the app are written by hand in src/lib/urdu.ts and bengali.ts and are not stored here.
export const textTranslations = sqliteTable(
  "text_translations",
  {
    lang: text("lang").notNull(), // ur | bn
    source: text("source").notNull(), // the English text, spaces tidied
    translated: text("translated").notNull(),
    createdAt: ts("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [primaryKey({ columns: [t.lang, t.source] })],
);

// The shop's receiving employee: opens his own link and PIN (like a master), ticks items in as they arrive and checks them.
export const receivers = sqliteTable("receivers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  token: text("token").notNull().unique(),
  pinHash: text("pin_hash").notNull(),
  sessionSecret: text("session_secret").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: ts("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
});

// What the receiving employee found for one box of one item ("sleeves ordered 24, received 25"). One row per item and box.
export const itemChecks = sqliteTable(
  "item_checks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: integer("item_id")
      .notNull()
      .references(() => orderItems.id),
    fieldKey: text("field_key").notNull(),
    received: text("received").notNull(), // "" when he only wrote what is wrong
    // "Raise issue": what he says is wrong with this box, in his words (empty = none)
    note: text("note").notNull().default(""),
    receiverId: integer("receiver_id"),
    checkedAt: ts("checked_at")
      .notNull()
      .$defaultFn(() => new Date()),
    // the office looked at a difference and dealt with it
    resolvedAt: ts("resolved_at"),
  },
  (t) => [uniqueIndex("item_checks_item_field").on(t.itemId, t.fieldKey)],
);

// Files the OFFICE adds to a sent shipment (the bill as a picture or PDF, a courier slip...). Office only: a master never sees them.
export const shipmentFiles = sqliteTable("shipment_files", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  shipmentId: integer("shipment_id")
    .notNull()
    .references(() => shipments.id),
  name: text("name").notNull(), // what the office calls it; starts as the file's own name
  kind: text("kind", { enum: ["image", "pdf"] }).notNull(),
  fileKey: text("file_key").notNull(),
  thumbKey: text("thumb_key"), // pictures only
  bytes: integer("bytes").notNull(),
  uploadedAt: ts("uploaded_at")
    .notNull()
    .$defaultFn(() => new Date()),
});
