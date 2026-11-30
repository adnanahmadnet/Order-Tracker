// "Copy values from Sherwani": the office fills a second item of the same kind from the first one. No database import:
// the customer form (in the browser) uses it.
import { isAuto, isDisplayOnly, noteKey } from "./items";

type Field = { key: string; type: string; label: string };

/**
 * The boxes that are copied. Never a picture field (the reference pictures belong to the design), headings, the boxes
 * filled from the order, or the design number: a second garment is often a different design.
 */
export function copyableFields<F extends Field>(fields: F[]): F[] {
  return fields.filter(
    (f) => f.type !== "picture" && !isDisplayOnly(f) && !isAuto(f) && !/^\s*design\s*(number|no\.?|#)\s*$/i.test(f.label),
  );
}

/** The copied boxes that can have pictures under them (a measurement or a text box). */
export function pictureBoxes<F extends Field>(fields: F[]): F[] {
  return copyableFields(fields).filter((f) => ["text", "longtext", "number"].includes(f.type));
}

/** Two items of the same kind: the same boxes to copy. */
export function sameForm(a: Field[], b: Field[]): boolean {
  const keys = (x: Field[]) => copyableFields(x).map((f) => f.key).sort().join("|");
  return keys(a) !== "" && keys(a) === keys(b);
}

/**
 * The target's boxes after copying: what the source has filled in goes over them (with its small note); a box the
 * source left empty keeps what the target has. Both maps are field key -> what is in the box now.
 * `replaced` counts the filled boxes of the target that would change.
 */
export function copiedValues(fields: Field[], source: Record<string, string>, target: Record<string, string>) {
  const values = { ...target };
  let replaced = 0;
  for (const f of copyableFields(fields)) {
    for (const key of [f.key, noteKey(f.key)]) {
      const from = source[key] ?? "";
      if (!from.trim()) continue;
      const old = values[key] ?? "";
      if (old.trim() && old !== from) replaced++;
      values[key] = from;
    }
  }
  return { values, replaced };
}
