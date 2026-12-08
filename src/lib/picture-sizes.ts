// How high pictures print (mm), chosen by the office on the Due date colour page. No database import: the browser
// preview uses this file too. The saved values are read in picture-size-settings.ts.

export type PictureSizes = {
  ref: number; // a picture of the "Reference picture" field
  field: number; // a picture under a field
  box: number; // a picture inside a box of the measurements table
  other: number; // the item's other pictures when there are one or two (more pictures print smaller, see otherHeightMm)
};

export const DEFAULT_SIZES: PictureSizes = { ref: 90, field: 42, box: 28, other: 70 };

export const SIZE_FIELDS: { key: keyof PictureSizes; name: string; hint: string; min: number; max: number }[] = [
  { key: "ref", name: "Reference picture", hint: "Pictures of the Reference picture box.", min: 30, max: 200 },
  { key: "other", name: "Other pictures", hint: "Design number pictures and the rest. Many pictures print smaller.", min: 20, max: 200 },
  { key: "field", name: "Picture under a box", hint: "For example under Embroidery details.", min: 20, max: 150 },
  { key: "box", name: "Picture in a measurement box", hint: "Never wider than its box.", min: 10, max: 60 },
];

/** Whole millimetres inside each size's range; anything else falls back to the default. */
export function cleanSizes(input: Partial<Record<keyof PictureSizes, unknown>> | null | undefined): PictureSizes {
  const sizes = { ...DEFAULT_SIZES };
  for (const f of SIZE_FIELDS) {
    const raw = input?.[f.key];
    const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
    if (Number.isInteger(n) && n >= f.min && n <= f.max) sizes[f.key] = n;
  }
  return sizes;
}

/** Height (mm) of the item's other pictures at the end of a page: fewer pictures = bigger. */
export function otherHeightMm(count: number, other: number = DEFAULT_SIZES.other): number {
  const share = count <= 2 ? 1 : count <= 4 ? 0.8 : count <= 8 ? 0.6 : 0.46;
  return Math.round(other * share);
}

/**
 * Long side (px) a picture needs in the PDF to stay sharp on paper at this printed height: 300 dots per inch, with room
 * for a picture that is wider than it is high. So a bigger printed size gets more pixels, never fewer dots per inch
 * (up to what was stored: 2400 px).
 */
export function printPx(mm: number): number {
  return Math.min(2400, Math.max(1000, Math.round((mm / 25.4) * 300 * 1.5)));
}
