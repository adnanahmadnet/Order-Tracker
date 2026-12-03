// Mens / Womens sections of the Product Images page. No database import, so the customer form (in the browser) can use it.

/** The two sections of the Product Images page. */
export const SECTIONS = [
  { key: "men", label: "Mens" },
  { key: "women", label: "Womens" },
] as const;
export type Section = (typeof SECTIONS)[number]["key"];
export const asSection = (v: unknown): Section => (v === "women" ? "women" : "men");

/** The section an item belongs to, from its group name ("Men > Sherwani" -> men, "Women", "Ladies", "Bridal" -> women); null when unclear. */
export function sectionOfGroup(group: string | undefined): Section | null {
  const g = (group ?? "").trim().toLowerCase();
  if (/^(women|womens|ladies|lady|bridal|girls?)\b/.test(g)) return "women";
  if (/^(men|mens|gents|boys?)\b/.test(g)) return "men";
  return null;
}
