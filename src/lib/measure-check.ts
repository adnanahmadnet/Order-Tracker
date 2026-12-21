// Before a customer is saved: compare the length of a sub product with its main product on the same customer
// (a kurta under a sherwani must be shorter), and warn when two items of different types have the very same length.
// Plain code, no database import.
import type { FieldDef } from "@/db/schema";
import { CATALOG } from "./boutique-catalog";

export type CheckItem = {
  /** how the form names this item's boxes ("v:<key>:<field>"): the item id, or the new item's key */
  key: string;
  label: string;
  kind: string | null;
  /** which item type it is (the template id): two items of one type may have the same length. Missing = told apart by kind. */
  type?: string | null;
  /** the office set this item type to "none, never compared" */
  never?: boolean;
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

// ---------------------------------------------------------------- the rules, which the office can change

export const RULE_HOWS = [
  { key: "less", label: "shorter / smaller than" },
  { key: "more", label: "longer / bigger than" },
  { key: "differ", label: "not the same as" },
  { key: "same", label: "the same as" },
] as const;
export type RuleHow = (typeof RULE_HOWS)[number]["key"];

/**
 * One rule: "the Length of <a> must be shorter than the Length of <b>, by at least <gap>".
 * A side is a product kind ("kurta": any item type that counts as a Kurta) or one item type ("t:12").
 * `box` is a word of the box's name ("chest"); empty = the garment length box.
 */
export type LengthRule = { id: string; a: string; how: RuleHow; b: string; box: string; gap: number; on: boolean };
export type LengthConfig = {
  rules: LengthRule[];
  /** also warn when two items of different types have exactly the same length */
  sameLength: boolean;
};

export const RULE_GAP_MAX = 20;
export const RULES_MAX = 80;

/** The rules the app starts with, from the product list: a Kurta shorter than a Sherwani, a Churidar longer than the Trouser... */
export function defaultRules(gap = 0): LengthRule[] {
  const out: LengthRule[] = [];
  for (const c of CATALOG) {
    for (const b of c.shorterThan ?? []) out.push({ id: `${c.key}-less-${b}`, a: c.key, how: "less", b, box: "", gap, on: true });
    for (const b of c.longerThan ?? []) out.push({ id: `${c.key}-more-${b}`, a: c.key, how: "more", b, box: "", gap, on: true });
  }
  return out;
}

const SIDE = /^(t:\d{1,9}|[a-z]{2,30})$/;

/** Rules as they came from the form or the database, made safe: unknown or broken ones are dropped. */
export function cleanRules(raw: unknown): LengthRule[] {
  if (!Array.isArray(raw)) return [];
  const out: LengthRule[] = [];
  const ids = new Set<string>();
  for (const r of raw.slice(0, RULES_MAX)) {
    if (!r || typeof r !== "object") continue;
    const v = r as Record<string, unknown>;
    const a = String(v.a ?? "");
    const b = String(v.b ?? "");
    if (!SIDE.test(a) || !SIDE.test(b) || !RULE_HOWS.some((h) => h.key === v.how)) continue;
    const gap = Math.round(Number(v.gap) * 2) / 2; // half inches
    let id = String(v.id ?? "").replace(/[^\w-]/g, "").slice(0, 60) || `r${out.length}`;
    while (ids.has(id)) id += "x";
    ids.add(id);
    out.push({
      id,
      a,
      b,
      how: v.how as RuleHow,
      box: String(v.box ?? "").replace(/\s+/g, " ").trim().slice(0, 30),
      gap: Number.isFinite(gap) ? Math.min(RULE_GAP_MAX, Math.max(0, gap)) : 0,
      on: v.on !== false,
    });
  }
  return out;
}

const isLengthBox = (box: string) => box === "" || /^(length|lenght)$/i.test(box);

/** The box a rule looks at on one form: the garment length, or the first text or measurement box with that word in its name. */
export function ruleField(fields: FieldDef[], box: string): FieldDef | null {
  if (isLengthBox(box)) return lengthField(fields);
  const want = box.toLowerCase();
  const boxes = fields.filter((f) => f.type === "number" || f.type === "text");
  return boxes.find((f) => f.label.trim().toLowerCase() === want) ?? boxes.find((f) => f.label.toLowerCase().includes(want)) ?? null;
}

/** Does this item count for one side of a rule? */
const onSide = (it: CheckItem, side: string) => (side.startsWith("t:") ? it.type === side.slice(2) : it.kind !== null && it.kind === side);

/** One rule in plain words, for the settings page: "Kurta: Length must be shorter than Sherwani: Length, by at least 2". */
export function ruleWords(r: LengthRule, nameOf: (side: string) => string): string {
  const box = isLengthBox(r.box) ? "Length" : r.box;
  const len = isLengthBox(r.box);
  const how = { less: len ? "must be shorter than" : "must be smaller than", more: len ? "must be longer than" : "must be bigger than", differ: "must not be the same as", same: "must be the same as" }[r.how];
  const by = r.gap > 0 ? (r.how === "same" ? `, give or take ${show(r.gap)}` : `, by at least ${show(r.gap)}`) : "";
  return `${nameOf(r.a)}: ${box} ${how} ${nameOf(r.b)}: ${box}${by}.`;
}

/**
 * The measurements that look wrong, by the office's rules. The first kurta is compared with the first sherwani,
 * the second with the second (with fewer sherwanis, the last one). A number instead of the rules = the usual
 * rules with that gap (how much shorter or longer it must at least be; 0 = only the same or the wrong way round).
 */
export function lengthProblems(items: CheckItem[], config: number | LengthConfig = 0): LengthProblem[] {
  const cfg: LengthConfig = typeof config === "number" ? { rules: defaultRules(config), sameLength: true } : config;
  const out: LengthProblem[] = [];
  const said = new Set<string>(); // pairs of boxes already listed
  const read = (it: CheckItem, box: string) => {
    const field = ruleField(it.fields, box);
    const n = field ? readNumber(it.values[field.key]) : null;
    return field && n !== null ? { it, field, n } : null;
  };
  const rules = cfg.rules.filter((r) => r.on);

  for (const item of items) {
    for (const r of rules) {
      if (!onSide(item, r.a)) continue;
      const sub = read(item, r.box);
      if (!sub) continue;
      const subs = items.filter((x) => onSide(x, r.a) && read(x, r.box));
      const mains = items.filter((x) => x !== item && onSide(x, r.b)).map((x) => read(x, r.box)).filter((x) => x !== null);
      if (mains.length === 0) continue;
      const main = mains[Math.min(subs.indexOf(item), mains.length - 1)];
      const len = isLengthBox(r.box);
      const a = `${sub.it.label}: ${sub.field.label} (${show(sub.n)})`;
      const b = `${main.it.label}: ${main.field.label} (${show(main.n)})`;
      let text: string;
      if (r.how === "less" || r.how === "more") {
        const wanted = r.how === "less" ? (len ? "shorter" : "smaller") : len ? "longer" : "bigger";
        const other = r.how === "less" ? (len ? "longer" : "bigger") : len ? "shorter" : "smaller";
        const diff = r.how === "less" ? main.n - sub.n : sub.n - main.n; // how far it is on the right side
        if (diff > 0 && diff >= r.gap) continue;
        const how = diff === 0 ? "is the same as" : diff < 0 ? `is ${other} than` : `is only ${show(diff)} ${wanted} than`;
        text = `${a} ${how} ${b}. ${r.gap > 0 ? `It should be at least ${show(r.gap)} ${wanted}.` : `It should be ${wanted}.`}`;
      } else {
        const apart = Math.abs(sub.n - main.n);
        if (r.how === "differ") {
          if (apart > 0 && apart >= r.gap) continue;
          text = apart === 0 ? `${a} is the same as ${b}. It should be different.` : `${a} is only ${show(apart)} apart from ${b}. It should differ by at least ${show(r.gap)}.`;
        } else {
          if (apart <= r.gap) continue;
          text = `${a} is not the same as ${b}. ${r.gap > 0 ? `They should be within ${show(r.gap)} of each other.` : "They should match."}`;
        }
      }
      const keys = [`${sub.it.key}:${sub.field.key}`, `${main.it.key}:${main.field.key}`];
      const pair = [...keys].sort().join("|");
      if (said.has(pair)) continue;
      said.add(pair);
      out.push({ text, keys });
    }
  }

  // Any two items of different types with exactly the same length (often a value copied from the other item and not
  // changed): each later item is held against the FIRST item that has that length, so a fourth Sherwani is not blamed for the shoes. Client request, 21 Dec 2026.
  if (!cfg.sameLength) return out;
  const measured = items.map((it) => read(it, "")).filter((x) => x !== null);
  const typeOf = (it: CheckItem) => it.type ?? it.kind;
  measured.forEach((cur, i) => {
    if (cur.it.never) return;
    const twin = measured.slice(0, i).find((m) => !m.it.never && m.n === cur.n);
    if (!twin || (typeOf(twin.it) !== null && typeOf(twin.it) === typeOf(cur.it))) return;
    const keys = [`${cur.it.key}:${cur.field.key}`, `${twin.it.key}:${twin.field.key}`];
    if (said.has([...keys].sort().join("|"))) return; // already listed by a rule above
    out.push({ text: `${cur.it.label}: ${cur.field.label} (${show(cur.n)}) is the same as ${twin.it.label}: ${twin.field.label} (${show(twin.n)}). Change it if it should differ.`, keys });
  });
  return out;
}
