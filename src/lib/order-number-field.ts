import type { FieldDef } from "@/db/schema";

/**
 * An "Order number" box on an item starts with the office's order number. A master counts his orders himself, so
 * for him a box that still holds the office's number shows his own. A number the office typed by hand stays.
 */
export function withOrderNumber(fields: FieldDef[], values: Record<string, string>, officeNumber: number, shownNumber: number): Record<string, string> {
  if (officeNumber === shownNumber) return values;
  const out = { ...values };
  for (const f of fields) if (f.type === "ordernumber" && (out[f.key] ?? "").trim() === String(officeNumber)) out[f.key] = String(shownNumber);
  return out;
}
