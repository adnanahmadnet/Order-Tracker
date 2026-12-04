// The sections of the Product page. No database import, so the browser (customer form, section dropdown) can use it.

/** The two built-in sections. The office can add more (see listSections in designs.ts). */
export const SECTIONS = [
  { key: "men", label: "Mens" },
  { key: "women", label: "Womens" },
] as const;
/** "men", "women", or the name of a section the office added (its key and label are the same). */
export type Section = string;
export type SectionOption = { key: Section; label: string };
export const sectionLabel = (key: Section): string => SECTIONS.find((s) => s.key === key)?.label ?? key;
export const SECTION_NAME_MAX = 30;

/** The section an item belongs to, from its group name ("Men > Sherwani" -> men, "Women", "Ladies", "Bridal" -> women); null when unclear. */
export function sectionOfGroup(group: string | undefined): "men" | "women" | null {
  const g = (group ?? "").trim().toLowerCase();
  if (/^(women|womens|ladies|lady|bridal|girls?)\b/.test(g)) return "women";
  if (/^(men|mens|gents|boys?)\b/.test(g)) return "men";
  return null;
}
