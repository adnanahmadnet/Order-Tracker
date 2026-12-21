/**
 * Body measurements: ONE ready list of measurements for a customer (no garment names), each with a box for the
 * number (or words) and a note picked from a list ("Add 1 inch"). The office changes the list and the notes on
 * Settings > Body measurements. No database import: the browser form uses this too.
 */

export type BodyConfig = { rows: string[]; notes: string[]; /** the tags that can be ticked under the comment */ tags: string[] };

/** One filled measurement of a customer. The name is kept with it, so a later change of the list never loses it. */
export type BodyRow = { name: string; value: string; note: string };
/** A comment with a name the office gave it ("Sherwani"): it shows by itself on the customer's item of that name. */
export type BodyComment = { name: string; text: string };
export type CustomerBody = {
  rows: BodyRow[];
  /** the office's own words, each under a name */
  comments?: BodyComment[];
  /** older saves had one nameless comment; read as a comment named "General" */
  comment?: string;
  /** the tags ticked under the comments */
  tags?: string[];
};
export const GENERAL = "General";
export const BODY_COMMENTS_MAX = 20;

/** The comments of a saved body, the old single one included. */
export function bodyComments(body: CustomerBody | null | undefined): BodyComment[] {
  const out = [...(body?.comments ?? [])];
  if (body?.comment) out.unshift({ name: GENERAL, text: body.comment });
  return out;
}

/**
 * The comments that belong on an item: those whose name is the item's name ("Sherwani" on "Sharwani 2" too, by the
 * kind both count as). A "General" comment belongs to no item.
 */
export function commentsForItem(body: CustomerBody | null | undefined, item: { label: string; typeName: string; kind: string | null }, kindOf: (name: string) => string | null): BodyComment[] {
  const low = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const names = [low(item.label), low(item.typeName)].filter(Boolean);
  return bodyComments(body).filter((c) => {
    const n = low(c.name);
    if (!n || n === low(GENERAL)) return false;
    if (names.some((x) => x === n || x.startsWith(`${n} `) || n === x)) return true;
    const kind = kindOf(c.name);
    return !!kind && kind === item.kind;
  });
}

export const BODY_NAME_MAX = 40;
export const BODY_VALUE_MAX = 40;
export const BODY_NOTE_MAX = 60;
export const BODY_ROWS_MAX = 60;
export const BODY_NOTES_MAX = 40;
export const BODY_TAGS_MAX = 40;
export const BODY_TAG_MAX = 40;
export const BODY_COMMENT_MAX = 1000;

export const DEFAULT_BODY: BodyConfig = {
  rows: [
    "Neck",
    "Shoulder",
    "Chest",
    "Upper chest",
    "Lower chest",
    "Waist",
    "Hip",
    "Sleeve length",
    "Armhole",
    "Bicep",
    "Elbow",
    "Wrist",
    "Cross front",
    "Cross back",
    "Front neck depth",
    "Top length",
    "Daman",
    "Chaak",
    "Pant length",
    "Thigh",
    "Knee",
    "Calf",
    "Bottom",
    "Inseam",
    "Rise",
  ],
  notes: ["Add 1/2 inch", "Add 1 inch", "Add 2 inches", "1/2 inch less", "1 inch less", "2 inches less", "Loose fit", "Tight fit"],
  tags: ["Slim fit", "Regular fit", "Loose fit", "Broad shoulders", "Sloping shoulders", "Belly", "Long arms", "Measured over clothes", "Measure again"],
};

const tidy = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** A list of names, each once (capitals ignored), empty ones dropped. */
function names(raw: unknown, max: number, len: number): string[] {
  const out: string[] = [];
  for (const v of Array.isArray(raw) ? raw : []) {
    const name = tidy(v, len);
    if (name && !out.some((o) => o.toLowerCase() === name.toLowerCase())) out.push(name);
    if (out.length >= max) break;
  }
  return out;
}

/** What the Settings page sent, made safe. */
export function cleanBodyConfig(raw: unknown): BodyConfig {
  const r = (raw ?? {}) as { rows?: unknown; notes?: unknown; tags?: unknown };
  return { rows: names(r.rows, BODY_ROWS_MAX, BODY_NAME_MAX), notes: names(r.notes, BODY_NOTES_MAX, BODY_NOTE_MAX), tags: names(r.tags, BODY_TAGS_MAX, BODY_TAG_MAX) };
}

/** What the customer form sent, made safe: only the measurements with a value or a note, the named comments and the ticked tags; null when there is nothing. */
export function cleanBody(raw: unknown): CustomerBody | null {
  const r = (raw ?? {}) as { rows?: unknown; comments?: unknown; tags?: unknown };
  const comments: BodyComment[] = [];
  for (const v of Array.isArray(r.comments) ? r.comments : []) {
    const x = (v ?? {}) as { name?: unknown; text?: unknown };
    const text = String(x.text ?? "").replace(/\r\n?/g, "\n").trim().slice(0, BODY_COMMENT_MAX);
    if (!text) continue;
    comments.push({ name: tidy(x.name, BODY_NAME_MAX) || GENERAL, text });
    if (comments.length >= BODY_COMMENTS_MAX) break;
  }
  const tags = names(r.tags, BODY_TAGS_MAX, BODY_TAG_MAX);
  const rows: BodyRow[] = [];
  for (const v of Array.isArray(r.rows) ? r.rows : []) {
    const x = (v ?? {}) as { name?: unknown; value?: unknown; note?: unknown };
    const row = { name: tidy(x.name, BODY_NAME_MAX), value: tidy(x.value, BODY_VALUE_MAX), note: tidy(x.note, BODY_NOTE_MAX) };
    if (!row.name || (!row.value && !row.note)) continue;
    if (rows.some((o) => o.name.toLowerCase() === row.name.toLowerCase())) continue;
    rows.push(row);
    if (rows.length >= BODY_ROWS_MAX) break;
  }
  if (!rows.length && !comments.length && !tags.length) return null;
  return { rows, ...(comments.length ? { comments } : {}), ...(tags.length ? { tags } : {}) };
}

/**
 * The lines to draw: the list's measurements in its order, each with what is saved, then saved ones the list no
 * longer has (so nothing typed ever disappears).
 */
export function bodyBoxes(saved: CustomerBody | null | undefined, list: string[]): BodyRow[] {
  const had = saved?.rows ?? [];
  const find = (name: string) => had.find((r) => r.name.toLowerCase() === name.toLowerCase());
  const rows: BodyRow[] = list.map((name) => ({ name, value: find(name)?.value ?? "", note: find(name)?.note ?? "" }));
  for (const r of had) if (!rows.some((o) => o.name.toLowerCase() === r.name.toLowerCase())) rows.push(r);
  return rows;
}

/** Reads the body block out of the customer form (names b:<n>:name | v | n, b:c:<n>:name | text, b:tag:<n>). */
export function bodyFromForm(get: (name: string) => string): CustomerBody | null {
  const rows: BodyRow[] = [];
  for (let i = 0; i < BODY_ROWS_MAX * 2; i++) {
    const name = get(`b:${i}:name`);
    if (!name) break;
    rows.push({ name, value: get(`b:${i}:v`), note: get(`b:${i}:n`) });
  }
  const tags: string[] = [];
  for (let i = 0; i < BODY_TAGS_MAX * 2; i++) if (get(`b:tag:${i}`)) tags.push(get(`b:tag:${i}`)); // an unticked tag sends nothing
  const comments: BodyComment[] = [];
  for (let i = 0; i < BODY_COMMENTS_MAX; i++) comments.push({ name: get(`b:c:${i}:name`), text: get(`b:c:${i}:text`) }); // empty ones are dropped
  return cleanBody({ rows, comments, tags });
}
