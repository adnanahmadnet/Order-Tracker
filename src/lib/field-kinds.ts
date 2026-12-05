// Changing the kind of a box that is already on an item form ("Kind of box" in the item builder). No database import:
// the builder runs in the browser.

/**
 * The kinds a box can be changed to. Each of them keeps any text as it was typed, and the box keeps its key, so what
 * customers already have in it (and the pictures under it) stays.
 */
export const KEEP_KINDS = ["text", "longtext", "number", "designnumber", "customername", "ordernumber", "deliverydate"] as const;

const FILLED_FROM_ORDER = ["designnumber", "customername", "ordernumber", "deliverydate"];
// a colour holds a code, and a picture or heading holds no text, so those are left as they are
const CAN_CHANGE = [...KEEP_KINDS, "select", "radio", "checkboxes", "yesno"] as string[];

/** Can this kind of box be changed to another kind? */
export const canChangeKind = (type: string) => CAN_CHANGE.includes(type);

type KindPatch = { type: string; required?: boolean; masterCanEdit?: boolean; pictures?: boolean; slip?: undefined };

/**
 * What to change on a builder row to make it the kind `to`. A box filled from the order has no "warn if empty",
 * "master can fill", picture switch or tailor slip switch, so those go off; everything else on the row stays.
 */
export function kindPatch(to: string): KindPatch {
  if (!(KEEP_KINDS as readonly string[]).includes(to)) throw new Error(`A box cannot be changed to "${to}".`);
  return FILLED_FROM_ORDER.includes(to) ? { type: to, required: false, masterCanEdit: false, pictures: false, slip: undefined } : { type: to };
}
