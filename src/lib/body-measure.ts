/**
 * Body measurements: ONE ready list of measurements for a customer (no garment names), each with a box for the
 * number (or words) and a note picked from a list ("Add 1 inch"). The office changes the list and the notes on
 * Settings > Body measurements. No database import: the browser form uses this too.
 */

/** A ready comment the office set up ("Sherwani"): it shows on the customer form with its own tags to tick. */
export type BodyCommentType = { name: string; tags: string[] };
export type BodyConfig = { rows: string[]; notes: string[]; /** the tags of a comment that is not one of the ready ones */ tags: string[]; /** the ready comments, each with its own tags */ comments: BodyCommentType[] };
export const BODY_TYPES_MAX = 20;

/** The tags a comment of this name can be given: its ready comment's own tags, else the general ones. */
export function tagsForComment(name: string, types: BodyCommentType[], general: string[]): string[] {
  const n = name.toLowerCase().replace(/\s+/g, " ").trim();
  return types.find((t) => t.name.toLowerCase() === n)?.tags ?? general;
}

/** One filled measurement of a customer. The name is kept with it, so a later change of the list never loses it. */
export type BodyRow = { name: string; value: string; note: string };
/** A comment with a name the office gave it ("Sherwani"): it shows by itself on the customer's item of that name. */
export type BodyComment = { name: string; text: string; /** the tags ticked on this comment */ tags?: string[] };
export type CustomerBody = {
  rows: BodyRow[];
  /** the office's own words, each under a name */
  comments?: BodyComment[];
  /** older saves had one nameless comment; read as a comment named "General" */
  comment?: string;
  /** older saves had one set of tags for all comments; read as the tags of the "General" comment */
  tags?: string[];
};
export const GENERAL = "General";
export const BODY_COMMENTS_MAX = 20;

/** The comments of a saved body, the old single one and the old shared tags included (both as "General"). */
export function bodyComments(body: CustomerBody | null | undefined): BodyComment[] {
  const out = [...(body?.comments ?? [])];
  if (body?.comment) out.unshift({ name: GENERAL, text: body.comment });
  if (body?.tags?.length) {
    const at = out.findIndex((c) => c.name === GENERAL);
    if (at < 0) out.unshift({ name: GENERAL, text: "", tags: body.tags });
    else out[at] = { ...out[at], tags: [...new Set([...(out[at].tags ?? []), ...body.tags])] };
  }
  return out;
}

/**
 * A comment as the text that goes into an item's Notes box: its words, and its tags on a "Tags:" line under them.
 * (The box itself is labelled "Body measurement comment" on the office's form.)
 */
export function commentNote(c: BodyComment): string {
  const tags = (c.tags ?? []).join(", ");
  return [c.text, tags ? `Tags: ${tags}` : ""].filter(Boolean).join("\n");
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
  comments: [],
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
  const r = (raw ?? {}) as { rows?: unknown; notes?: unknown; tags?: unknown; comments?: unknown };
  const comments: BodyCommentType[] = [];
  for (const v of Array.isArray(r.comments) ? r.comments : []) {
    const x = (v ?? {}) as { name?: unknown; tags?: unknown };
    const name = tidy(x.name, BODY_NAME_MAX);
    if (!name || comments.some((c) => c.name.toLowerCase() === name.toLowerCase())) continue; // each name once
    comments.push({ name, tags: names(x.tags, BODY_TAGS_MAX, BODY_TAG_MAX) });
    if (comments.length >= BODY_TYPES_MAX) break;
  }
  return { rows: names(r.rows, BODY_ROWS_MAX, BODY_NAME_MAX), notes: names(r.notes, BODY_NOTES_MAX, BODY_NOTE_MAX), tags: names(r.tags, BODY_TAGS_MAX, BODY_TAG_MAX), comments };
}

/** What the customer form sent, made safe: only the measurements with a value or a note, and the named comments with their ticked tags; null when there is nothing. */
export function cleanBody(raw: unknown): CustomerBody | null {
  const r = (raw ?? {}) as { rows?: unknown; comments?: unknown };
  const comments: BodyComment[] = [];
  for (const v of Array.isArray(r.comments) ? r.comments : []) {
    const x = (v ?? {}) as { name?: unknown; text?: unknown; tags?: unknown };
    const text = String(x.text ?? "").replace(/\r\n?/g, "\n").trim().slice(0, BODY_COMMENT_MAX);
    const tags = names(x.tags, BODY_TAGS_MAX, BODY_TAG_MAX);
    if (!text && !tags.length) continue; // tags alone are a comment too
    comments.push({ name: tidy(x.name, BODY_NAME_MAX) || GENERAL, text, ...(tags.length ? { tags } : {}) });
    if (comments.length >= BODY_COMMENTS_MAX) break;
  }
  const rows: BodyRow[] = [];
  for (const v of Array.isArray(r.rows) ? r.rows : []) {
    const x = (v ?? {}) as { name?: unknown; value?: unknown; note?: unknown };
    const row = { name: tidy(x.name, BODY_NAME_MAX), value: tidy(x.value, BODY_VALUE_MAX), note: tidy(x.note, BODY_NOTE_MAX) };
    if (!row.name || (!row.value && !row.note)) continue;
    if (rows.some((o) => o.name.toLowerCase() === row.name.toLowerCase())) continue;
    rows.push(row);
    if (rows.length >= BODY_ROWS_MAX) break;
  }
  if (!rows.length && !comments.length) return null;
  return { rows, ...(comments.length ? { comments } : {}) };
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

/** The tags ticked on comment n in the form (an unticked tag sends nothing). */
export function formTags(get: (name: string) => string, n: number): string[] {
  const tags: string[] = [];
  for (let t = 0; t < BODY_TAGS_MAX * 2; t++) if (get(`b:c:${n}:tag:${t}`)) tags.push(get(`b:c:${n}:tag:${t}`));
  return tags;
}

/** Reads the body block out of the customer form (names b:<n>:name | v | n, b:c:<n>:name | text | tag:<t>). */
export function bodyFromForm(get: (name: string) => string): CustomerBody | null {
  const rows: BodyRow[] = [];
  for (let i = 0; i < BODY_ROWS_MAX * 2; i++) {
    const name = get(`b:${i}:name`);
    if (!name) break;
    rows.push({ name, value: get(`b:${i}:v`), note: get(`b:${i}:n`) });
  }
  const comments: BodyComment[] = [];
  for (let i = 0; i < BODY_COMMENTS_MAX; i++) comments.push({ name: get(`b:c:${i}:name`), text: get(`b:c:${i}:text`), tags: formTags(get, i) }); // empty ones are dropped
  return cleanBody({ rows, comments });
}
