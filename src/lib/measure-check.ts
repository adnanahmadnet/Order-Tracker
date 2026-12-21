// Before a customer is saved: compare the length of a sub product with its main product on the same customer
// (a kurta under a sherwani must be shorter). Plain code, no database import.
import type { FieldDef } from "@/db/schema";
import { catalogItem } from "./boutique-catalog";

export type CheckItem = {
  /** how the form names this item's boxes ("v:<key>:<field>"): the item id, or the new item's key */
  key: string;
  label: string;
  kind: string | null;
  fields: FieldDef[];
  values: Record<string, string>;
};

export type LengthProblem = { text: string; keys: string[] };

/** The first number in what was typed: "40" -> 40, "da 32" -> 32, "17 1/2" -> 17.5; nothing to read -> null. */
export function readNumber(v: string | undefined): number | null {
  const m = /(\d+(?:\.\d+)?)(?:\s+(\d+)\s*\/\s*(\d+))?/.exec(v ?? "");
  if (!m) return null;
  const whole = Number(m[1]);
  return m[2] && Number(m[3]) > 0 ? whole + Number(m[2]) / Number(m[3]) : whole;
}

/** The garment length box of a form: a text or measurement box named "... length", not the sleeve's. */
export function lengthField(fields: FieldDef[]): FieldDef | null {
  return (
    fields.find((f) => (f.type === "number" || f.type === "text") && /length|lenght|lambai/i.test(f.label) && !/sleeve|arm|shoulder|collar|shoe|shawl|inseam/i.test(f.label)) ?? null
  );
}

const show = (n: number) => String(Math.round(n * 100) / 100);

/**
 * The lengths that look wrong. The first kurta is compared with the first sherwani, the second with the second
 * (with fewer sherwanis, the last one). `gap` = how much shorter (or longer) it must at least be; 0 = only
 * "the same or the wrong way round" is a problem.
 */
export function lengthProblems(items: CheckItem[], gap = 0): LengthProblem[] {
  const out: LengthProblem[] = [];
  const measured = items
    .map((it) => {
      const field = lengthField(it.fields);
      const n = field ? readNumber(it.values[field.key]) : null;
      return field && n !== null ? { it, field, n } : null;
    })
    .filter((x) => x !== null);
  const nth = new Map<string, number>(); // how many of this kind came before

  for (const sub of measured) {
    const def = catalogItem(sub.it.kind);
    if (!def) continue;
    const i = nth.get(def.key) ?? 0;
    nth.set(def.key, i + 1);
    for (const [targets, wanted] of [
      [def.shorterThan ?? [], "shorter"],
      [def.longerThan ?? [], "longer"],
    ] as const) {
      const mains = measured.filter((m) => m !== sub && m.it.kind !== null && targets.includes(m.it.kind));
      if (mains.length === 0) continue;
      const main = mains[Math.min(i, mains.length - 1)];
      const diff = wanted === "shorter" ? main.n - sub.n : sub.n - main.n; // how far it is on the right side
      if (diff > 0 && diff >= gap) continue;
      const a = `${sub.it.label}: ${sub.field.label} (${show(sub.n)})`;
      const b = `${main.it.label}: ${main.field.label} (${show(main.n)})`;
      const how = diff === 0 ? "is the same as" : diff < 0 ? (wanted === "shorter" ? "is longer than" : "is shorter than") : `is only ${show(diff)} ${wanted} than`;
      const should = gap > 0 ? `It should be at least ${show(gap)} ${wanted}.` : `It should be ${wanted}.`;
      out.push({ text: `${a} ${how} ${b}. ${should}`, keys: [`${sub.it.key}:${sub.field.key}`, `${main.it.key}:${main.field.key}`] });
    }
  }
  return out;
}
