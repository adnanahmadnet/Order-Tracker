// "Copy from another item": the office fills an item from another one of the same customer. Since 21 Dec 2026 the
// other item can be any kind (a Kurta from a Sherwani): the boxes with the same name are copied, the rest are left.
// No database import: the customer form (in the browser) uses it.
import { isAuto, isDesignBox, isDisplayOnly, noteKey } from "./items";

type Field = { key: string; type: string; label: string; options?: string[] };

/**
 * The boxes that are copied. Never a picture field (the reference pictures belong to the design), headings, the boxes
 * filled from the order, or the design number: a second garment is often a different design.
 */
export function copyableFields<F extends Field>(fields: F[]): F[] {
  return fields.filter((f) => f.type !== "picture" && !isDisplayOnly(f) && !isAuto(f) && !isDesignBox(f));
}

/** The copied boxes that can have pictures under them (a measurement or a text box). */
export function pictureBoxes<F extends Field>(fields: F[]): F[] {
  return copyableFields(fields).filter((f) => WRITING.includes(f.type));
}

const WRITING = ["text", "longtext", "number"]; // boxes that take any words: one can be copied into another
/** "Sleeve  Length:" and "sleeve length" are the same box. */
const nameOf = (label: string) => label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const kindOf = (f: Field) => (WRITING.includes(f.type) ? "writing" : f.type);

export type Pair<F extends Field = Field> = { from: F; to: F };

/**
 * Which box of the other item fills which box of this one: the same box (two items of one kind), else a box with
 * the same name and the same sort of answer. A name used twice is matched in order (first to first). A box with
 * no partner is left out, so it keeps what it has.
 */
export function matchBoxes<F extends Field>(source: F[], target: F[]): Pair<F>[] {
  const left = copyableFields(source);
  const used = new Set<F>();
  const out: Pair<F>[] = [];
  for (const to of copyableFields(target)) {
    const fits = (f: F) => !used.has(f) && kindOf(f) === kindOf(to);
    const from = left.find((f) => fits(f) && f.key === to.key && nameOf(f.label) === nameOf(to.label)) ?? left.find((f) => fits(f) && nameOf(f.label) !== "" && nameOf(f.label) === nameOf(to.label));
    if (!from) continue;
    used.add(from);
    out.push({ from, to });
  }
  return out;
}

/** Copying is offered when at least one box has a partner. */
export const canCopy = (source: Field[], target: Field[]) => matchBoxes(source, target).length > 0;

/** An answer picked from a list is copied only when this item's list has it too. */
function fitsChoices(to: Field, value: string): boolean {
  if (!["select", "radio", "checkboxes"].includes(to.type)) return true;
  const options = to.options ?? [];
  return value.split("\n").filter((v) => v.trim()).every((v) => options.includes(v));
}

/**
 * The target's boxes after copying: what the source has filled in goes over the matched boxes (with its small
 * note); a box the source left empty, or that has no partner, keeps what the target has. Both maps are field key ->
 * what is in the box now, each with its own item's keys. `replaced` counts the filled boxes of the target that would
 * change, `copied` the boxes that get a value.
 */
export function copiedValues(source: Field[], target: Field[], from: Record<string, string>, into: Record<string, string>) {
  const values = { ...into };
  let replaced = 0;
  let copied = 0;
  for (const pair of matchBoxes(source, target)) {
    const value = from[pair.from.key] ?? "";
    if (!value.trim() || !fitsChoices(pair.to, value)) continue;
    copied++;
    for (const [a, b] of [
      [pair.from.key, pair.to.key],
      [noteKey(pair.from.key), noteKey(pair.to.key)],
    ]) {
      const v = from[a] ?? "";
      if (!v.trim()) continue;
      const old = values[b] ?? "";
      if (old.trim() && old !== v) replaced++;
      values[b] = v;
    }
  }
  return { values, replaced, copied };
}
