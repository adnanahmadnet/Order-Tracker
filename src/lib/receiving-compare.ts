// How a received answer is compared with the ordered one. Plain code (no database), so the employee's form in the
// browser can show "Same as ordered" / "Not the same" while he types, with the same rule the server uses.

/** "17 1/2" -> 17.5, "24" -> 24, "3/4" -> 0.75; anything with other words in it -> null. */
function toNumber(s: string): number | null {
  const t = s.trim().replace(/\s+/g, " ");
  let m = /^(\d+(?:\.\d+)?)$/.exec(t);
  if (m) return Number(m[1]);
  m = /^(\d+) (\d+)\/(\d+)$/.exec(t);
  if (m && Number(m[3]) > 0) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = /^(\d+)\/(\d+)$/.exec(t);
  if (m && Number(m[2]) > 0) return Number(m[1]) / Number(m[2]);
  return null;
}

/** The `item_checks.field_key` of the row that says "this item was not in the box" (not a form box; "__" never starts a field key). */
export const MISSING_KEY = "__missing";

const plain = (s: string) => s.split("\n").map((x) => x.trim().replace(/\s+/g, " ").toLowerCase()).filter(Boolean).join("\n");

/** Is what arrived the same as what was ordered? Numbers compare as numbers ("24" = "24.0" = "24 0/1"), words ignore capitals and spaces. */
export function sameAnswer(ordered: string, received: string): boolean {
  const a = toNumber(ordered);
  const b = toNumber(received);
  if (a !== null && b !== null) return Math.abs(a - b) < 1e-9;
  return plain(ordered) === plain(received);
}

/**
 * What is saved as `received` when he pressed the tick on a box: "it is right". A marker, not a copy of the ordered answer,
 * so it stays right when the office later corrects what was ordered.
 */
export const GOOD = "__good";

/** open = not looked at yet; issue = a different answer, or an issue raised (the cross); ok = ticked as right, or the same answer, and no issue. */
export function rowState(ordered: string, received: string, note: string): "open" | "ok" | "issue" {
  if (note.trim()) return "issue";
  if (received === GOOD) return "ok";
  if (!received.trim()) return "open";
  return sameAnswer(ordered, received) ? "ok" : "issue";
}
