/**
 * Body measurements: ONE ready list of measurements for a customer (no garment names), each with a box for the
 * number (or words) and a note picked from a list ("Add 1 inch"). The office changes the list and the notes on
 * Settings > Body measurements. No database import: the browser form uses this too.
 */

export type BodyConfig = { rows: string[]; notes: string[] };

/** One filled measurement of a customer. The name is kept with it, so a later change of the list never loses it. */
export type BodyRow = { name: string; value: string; note: string };
export type CustomerBody = { rows: BodyRow[] };

export const BODY_NAME_MAX = 40;
export const BODY_VALUE_MAX = 40;
export const BODY_NOTE_MAX = 60;
export const BODY_ROWS_MAX = 60;
export const BODY_NOTES_MAX = 40;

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
  const r = (raw ?? {}) as { rows?: unknown; notes?: unknown };
  return { rows: names(r.rows, BODY_ROWS_MAX, BODY_NAME_MAX), notes: names(r.notes, BODY_NOTES_MAX, BODY_NOTE_MAX) };
}

/** What the customer form sent, made safe: only the measurements with a value or a note; null when there is none. */
export function cleanBody(raw: unknown): CustomerBody | null {
  const r = (raw ?? {}) as { rows?: unknown };
  const rows: BodyRow[] = [];
  for (const v of Array.isArray(r.rows) ? r.rows : []) {
    const x = (v ?? {}) as { name?: unknown; value?: unknown; note?: unknown };
    const row = { name: tidy(x.name, BODY_NAME_MAX), value: tidy(x.value, BODY_VALUE_MAX), note: tidy(x.note, BODY_NOTE_MAX) };
    if (!row.name || (!row.value && !row.note)) continue;
    if (rows.some((o) => o.name.toLowerCase() === row.name.toLowerCase())) continue;
    rows.push(row);
    if (rows.length >= BODY_ROWS_MAX) break;
  }
  return rows.length ? { rows } : null;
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

/** Reads the body lines out of the customer form (names b:<n>:name | v | n). */
export function bodyFromForm(get: (name: string) => string): CustomerBody | null {
  const rows: BodyRow[] = [];
  for (let i = 0; i < BODY_ROWS_MAX * 2; i++) {
    const name = get(`b:${i}:name`);
    if (!name) break;
    rows.push({ name, value: get(`b:${i}:v`), note: get(`b:${i}:n`) });
  }
  return cleanBody({ rows });
}
