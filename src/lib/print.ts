import { numberFor } from "./master-number";
import { withOrderNumber } from "./order-number-field";
import type { FieldDef } from "@/db/schema";
import { displayValue, isAuto, isDisplayOnly, itemDesign, noteFieldKeys, noteKey } from "./items";
import { onSlip, underMeasurements } from "./slip-fields";
import { getOrder, listItems } from "./orders";
import { referencePhotos } from "./stages";
import { DEFAULT_SIZES, otherHeightMm, type PictureSizes } from "./picture-sizes";
import { pictureSizes } from "./picture-size-settings";

export type SheetItem = {
  label: string;
  colour: string;
  // in the order of the form; headings and notes are printed too (kind) and have no value.
  // photoIds: the pictures added under this field, printed right under it.
  // measure: a number box (with a unit). It sits in the measurements table at its place in the form.
  // note: the small note under a measurement box; newRow / perRow: where the printed measurement rows break
  details: { label: string; value: string; kind?: "heading" | "note"; photoIds?: number[]; measure?: boolean; note?: string; newRow?: boolean; perRow?: number }[];
  measures: { label: string; value: string }[];
  photoIds: number[]; // the item's other pictures (picture fields), printed at the end
  refPhotoIds?: number[]; // the ones of photoIds from the "Reference picture" field, printed REF_PHOTO_MM high
  // the tailor slip: the measurements of this item again, in short names, to cut off and hand to the karigar. No dates.
  // head: the extra details the office switched on for the slip's header line (never a date)
  slip?: { cells: GridCell[]; cols: number; notes: string[]; noteLabels?: string[]; head?: SlipHead };
  // the karigar paper: the measurements the karigar's own paper is written from, in short names, in the rows the office laid out
  karigar?: { title: string; cols: number; rows: { label: string; value: string }[][] };
};

/** One box of the printed measurements: the name above, the value under it, a small note under that. */
export type GridCell = { label: string; value: string; note?: string; photoIds?: number[]; newRow?: boolean };

/** Does the printed order have any tailor slip? (The "Download tailor slips" button shows only then.) */
export const hasSlips = (data: PrintData) => data.sheets.some((sh) => sh.items.some((i) => i.slip));

/** Extra details in the tailor slip's header line, each one only when the item's "Printed slips" switches it on. */
export type SlipHead = { design?: string; colour?: string; count?: string };

/** The slip's item title: "Sherwani Measurements", with "(1 of 2)" when the count is switched on and the item is there twice. */
export const slipItemTitle = (label: string, head?: SlipHead) => `${label} Measurements${head?.count ? ` (${head.count})` : ""}`;

/** The other header details, in order: "Design 1992", "Colour Offwhite". */
export const slipExtras = (head?: SlipHead) => [head?.design ? `Design ${head.design}` : "", head?.colour ? `Colour ${head.colour}` : ""].filter(Boolean);

/** The item's colour for the slip: a filled colour field, the fabric's first ("Fabric Color" before "Embroidery color"). */
export function itemColour(fields: FieldDef[], values: Record<string, string>): string {
  const found = fields
    .filter((f) => (f.type === "color" || ((f.type === "text" || f.type === "select" || f.type === "radio") && /colou?r/i.test(f.label))) && values[f.key]?.trim())
    .map((f) => ({ fabric: /fabric/i.test(f.label), value: displayValue(f, values[f.key]) }));
  return (found.find((c) => c.fabric) ?? found[0])?.value ?? "";
}

/** Boxes in one printed row when the form does not say (the tailor's own sheet has 7 and 5). */
export const DEFAULT_PER_ROW = 4;

/** The cells cut into printed rows: a row is full at `cols` boxes, or ends early before a box that starts a new row. */
export function gridRows(cells: GridCell[], cols: number): GridCell[][] {
  const rows: GridCell[][] = [];
  for (const c of cells) {
    const last = rows[rows.length - 1];
    if (!last || last.length >= cols || (c.newRow && last.length > 0)) rows.push([c]);
    else last.push(c);
  }
  return rows;
}

/** One printed page: one item type (or a group of item types that share a page). */
export type Sheet = { key: string; title: string; items: SheetItem[]; design?: string }; // design: its items' design number(s)

/**
 * The karigar paper of one item: the boxes the office put in rows (or, when it did not, the measurement boxes in form
 * order, `perRow` to a row), as short name + value. A box with no answer is left out; an empty row is dropped.
 */
export function buildKarigarPaper(
  fields: import("@/db/schema").FieldDef[],
  values: Record<string, string>,
  layout: import("@/db/schema").PrintLayout | undefined,
  perRow: number,
): { cols: number; rows: { label: string; value: string }[][] } | null {
  const byKey = new Map(fields.map((f) => [f.key, f]));
  const cell = (key: string) => {
    const f = byKey.get(key);
    const value = f ? displayValue(f, values[key]) : "";
    return f && value ? { label: f.short?.trim() || f.label, value } : null;
  };
  let keyRows = (layout?.karigarRows ?? []).map((r) => r.filter((k) => byKey.has(k)));
  if (!keyRows.some((r) => r.length)) {
    const measure = noteFieldKeys(fields);
    const keys = fields.filter((f) => measure.has(f.key) && !isAuto(f)).map((f) => f.key);
    keyRows = [];
    for (let i = 0; i < keys.length; i += perRow) keyRows.push(keys.slice(i, i + perRow));
  }
  const rows = keyRows.map((r) => r.map(cell).filter((c): c is { label: string; value: string } => c !== null)).filter((r) => r.length > 0);
  return rows.length ? { cols: Math.max(4, ...rows.map((r) => r.length)), rows } : null;
}

export type PrintData = {
  orderNumber: number;
  customerName: string;
  designNumber: string | null; // the order's
  karigarDueDate: string; // never "My due date": the printout travels with the fabric
  dueLabel: string; // the same date in words, like "5 November 2026"
  notes: string;
  sheets: Sheet[];
  sizes?: PictureSizes; // how high pictures print, set by the office (missing = the defaults)
};

/** "2026-11-05" -> "5 November 2026". */
export function longDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/**
 * Pages for an order: one per item type. Picture / measurement sizing is decided by the renderers.
 */
/** `masterId`: the printout a master makes carries HIS number for the order, not the office's. */
export function buildPrintData(orderId: number, masterId?: number): PrintData | null {
  const office = getOrder(orderId);
  if (!office) return null;
  const order = masterId ? { ...office, orderNumber: numberFor(masterId, orderId, office.orderNumber) } : office;

  const sheets = new Map<string, Sheet>();
  // an "Order number" box that still holds the office's number shows the master his own
  const items = listItems(orderId).map((i) => ({ ...i, values: withOrderNumber(i.snapshot.fields, i.values, office.orderNumber, order.orderNumber) }));
  // the tailor slip header extras the item's "Printed slips" switched on (design number, colour, "1 of 2")
  const kindOf = (i: (typeof items)[number]) => `t:${i.templateId ?? i.snapshot.templateName}`;
  const slipHead = (item: (typeof items)[number]): { head?: SlipHead } => {
    const show = item.snapshot.print?.slipShow ?? {};
    const same = items.filter((i) => kindOf(i) === kindOf(item));
    const head: SlipHead = {
      ...(show.design && itemDesign(item.snapshot.fields, item.values, order.designNumber) ? { design: itemDesign(item.snapshot.fields, item.values, order.designNumber)! } : {}),
      ...(show.colour && itemColour(item.snapshot.fields, item.values) ? { colour: itemColour(item.snapshot.fields, item.values) } : {}),
      ...(show.count && same.length > 1 ? { count: `${same.indexOf(item) + 1} of ${same.length}` } : {}),
    };
    return Object.keys(head).length ? { head } : {};
  };
  for (const item of items) {
    const key = `t:${item.templateId ?? item.snapshot.templateName}`;
    const sheet = sheets.get(key) ?? { key, title: item.snapshot.templateName, items: [] };
    sheets.set(key, sheet);
    // the page's header carries the design number(s) of the items on it ("1992" or "1992, 1991 Spiderman")
    const own = itemDesign(item.snapshot.fields, item.values, order.designNumber);
    const listed = sheet.design ? sheet.design.split(", ") : [];
    if (own && !listed.includes(own)) sheet.design = [...listed, own].join(", ");

    // pictures added under a field are printed under that field; the rest go at the end
    const pics = referencePhotos(item.id);
    const under = (key: string) => pics.filter((r) => r.fieldKey === key).map((r) => r.id);
    const attachedKeys = new Set(item.snapshot.fields.filter((f) => f.type !== "picture").map((f) => f.key)); // under any text or number box
    // the "Reference picture" field's pictures print larger (REF_PHOTO_MM)
    const refKeys = new Set(item.snapshot.fields.filter((f) => f.type === "picture" && isReferenceField(f.label)).map((f) => f.key));

    const flow = item.snapshot.fields
      .filter((f) => f.type !== "picture")
      .map((f) => ({ f, value: displayValue(f, item.values[f.key]), photoIds: under(f.key) }))
      .filter((x) => isDisplayOnly(x.f) || x.value || x.photoIds.length > 0);
    // which slips this item prints (the builder's "Printed slips"; an item with nothing chosen prints the tailor slip)
    const slipStyle = item.snapshot.print?.slip ?? "tailor";
    const wantsTailor = slipStyle === "tailor" || slipStyle === "both";
    const measureHead = item.snapshot.fields.find((f) => f.type === "heading" && /measure/i.test(f.label));
    const karigar = slipStyle === "karigar" || slipStyle === "both" ? buildKarigarPaper(item.snapshot.fields, item.values, item.snapshot.print, measureHead?.perRow ?? DEFAULT_PER_ROW) : null;
    // the tailor slip: every answered field that is "On tailor slip" (its own switch, or by default everything under a
    // Measurements heading); long answers go below the table. Pictures, headings, notes and the dates never do.
    const slipCells: GridCell[] = [];
    const slipNotes: string[] = [];
    const slipNoteLabels: string[] = []; // the field name of each note, so "Do this ASAP" is shown as "Notes: Do this ASAP"
    let slipCols = DEFAULT_PER_ROW;
    const underMeasure = underMeasurements(item.snapshot.fields);
    for (const [i, f] of item.snapshot.fields.entries()) {
      if (f.type === "heading" && /measure/i.test(f.label) && f.perRow) slipCols = f.perRow;
      if (!onSlip(f, underMeasure[i])) continue;
      const v = displayValue(f, item.values[f.key]);
      if (!v) continue;
      // a picked answer (dropdown / choose one) is a short answer: it keeps its place and name in the grid, however long
      const picked = (f.type === "select" || f.type === "radio") && !v.includes("\n") && v.length <= 60;
      if (!picked && (f.type === "longtext" || v.includes("\n") || v.length > 24)) { slipNotes.push(v); slipNoteLabels.push(f.short?.trim() || f.label); }
      else {
        const note = item.values[noteKey(f.key)];
        slipCells.push({ label: f.short?.trim() || f.label, value: v, ...(note ? { note } : {}), ...(f.newRow ? { newRow: true } : {}) });
      }
    }
    sheet.items.push({
      label: item.label,
      colour: item.snapshot.colour,
      details: flow.map((x) => ({
        label: x.f.label,
        value: x.value,
        kind: isDisplayOnly(x.f) ? (x.f.type as "heading" | "note") : undefined,
        ...(x.photoIds.length > 0 ? { photoIds: x.photoIds } : {}),
        ...(x.f.type === "number" ? { measure: true } : {}),
        ...(item.values[noteKey(x.f.key)] ? { note: item.values[noteKey(x.f.key)] } : {}),
        ...(x.f.newRow ? { newRow: true } : {}),
        ...(x.f.type === "heading" && x.f.perRow ? { perRow: x.f.perRow } : {}),
      })),
      measures: flow.filter((x) => x.f.type === "number").map((x) => ({ label: x.f.label, value: x.value })),
      photoIds: pics.filter((r) => !attachedKeys.has(r.fieldKey ?? "")).map((r) => r.id),
      refPhotoIds: pics.filter((r) => r.fieldKey && refKeys.has(r.fieldKey)).map((r) => r.id),
      ...(slipCells.length + slipNotes.length > 0 && wantsTailor ? { slip: { cells: slipCells, cols: slipCols, notes: slipNotes, noteLabels: slipNoteLabels, ...slipHead(item) } } : {}),
      ...(karigar ? { karigar: { title: `${order.customerName} (${order.orderNumber})`, ...karigar } } : {}),
    });
  }

  return {
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    designNumber: order.designNumber,
    karigarDueDate: order.karigarDueDate,
    dueLabel: longDate(order.karigarDueDate),
    notes: order.details,
    sheets: [...sheets.values()],
    sizes: pictureSizes(),
  };
}

// Picture sizes were made about 1.75 times bigger on 8 Dec 2026 (client: the karigar could not make out the details).
// These are the DEFAULTS: the office sets its own on the Due date colour page (PrintData.sizes, picture-sizes.ts).

/** Height (mm) of a picture printed under a field. */
export const FIELD_PHOTO_MM = DEFAULT_SIZES.field;

/** Height (mm) of a picture inside a box of the measurements table (a field with up to MAX_CELL_PHOTOS pictures stays in the table). */
export const FIELD_CELL_PHOTO_MM = DEFAULT_SIZES.box;
export const MAX_CELL_PHOTOS = 3;

/** Pictures of the "Reference picture" field always print this high (mm), however many there are (by request 14 Nov 2026). */
export const REF_PHOTO_MM = DEFAULT_SIZES.ref;

/** A picture field named "Reference picture" (any spelling of reference, any case). */
export const isReferenceField = (label: string) => /^\s*refer[ae]nce\s+pictures?\s*$/i.test(label);

/** Picture height (mm) for the item's other pictures at the end of a page: fewer pictures = bigger. */
export function photoHeightMm(sheet: Sheet, other: number = DEFAULT_SIZES.other): number {
  return otherHeightMm(sheet.items.reduce((sum, i) => sum + i.photoIds.length, 0), other);
}

/** Every picture id used on the sheets, field pictures included (the PDF fetches them all). */
export function allPhotoIds(data: PrintData): number[] {
  return data.sheets.flatMap((sh) => sh.items.flatMap((i) => [...i.photoIds, ...i.details.flatMap((d) => d.photoIds ?? [])]));
}

export type Block =
  | { type: "heading"; label: string; measure: boolean }
  | { type: "note"; label: string }
  | { type: "row"; label: string; value: string; photoIds: number[] }
  | { type: "grid"; cols: number; cells: GridCell[] };

/**
 * The order the printed item is drawn in: headings, rows (each with the pictures added under that field), and a grid for
 * measurements (short answers under a "Measurements" heading, and number fields). The grid has `cols` boxes in a row
 * (the heading's "boxes in one printed row"; a box can also start a new row), like the tailor's own sheet. Notes under a
 * Measurements heading are instructions for the office, so they are not printed.
 */
export function layoutDetails(details: SheetItem["details"], measures: SheetItem["measures"]): Block[] {
  const out: Block[] = [];
  let inMeasure = false;
  let cols = DEFAULT_PER_ROW;
  let cells: GridCell[] = [];
  const flush = () => {
    if (cells.length > 0) out.push({ type: "grid", cols, cells });
    cells = [];
  };
  for (const d of details) {
    if (d.kind === "heading") {
      flush();
      inMeasure = /measure/i.test(d.label);
      cols = d.perRow ?? DEFAULT_PER_ROW;
      out.push({ type: "heading", label: d.label, measure: inMeasure });
    } else if (d.kind === "note") {
      if (!inMeasure) out.push({ type: "note", label: d.label });
    } else if ((inMeasure || d.measure) && (d.photoIds?.length ?? 0) <= MAX_CELL_PHOTOS && d.value.length <= 24 && !d.value.includes("\n")) {
      // a short answer stays in the table even with a few pictures (they sit small inside its box), so the table is never cut in pieces
      cells.push({
        label: d.label,
        value: d.value,
        ...(d.note ? { note: d.note } : {}),
        ...(d.newRow ? { newRow: true } : {}),
        ...(d.photoIds?.length ? { photoIds: d.photoIds } : {}),
      });
    } else {
      flush();
      out.push({ type: "row", label: d.label, value: d.value, photoIds: d.photoIds ?? [] });
    }
  }
  flush();
  // older data (number boxes only in `measures`): they go in a table at the end
  if (measures.length > 0 && !details.some((d) => d.measure)) out.push({ type: "grid", cols: DEFAULT_PER_ROW, cells: measures });
  return out;
}
