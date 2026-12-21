// The products a boutique makes, by gender and family, with which one is the MAIN product of a family (it carries
// the full measurements) and which are SUB products cut from the same body (kurta under a sherwani...).
// No database import: the Items page, the item page and the length check all read it.

export type Gender = "men" | "women";
export type Family = "upper" | "lower" | "head" | "feet" | "extras";

export const FAMILIES: { key: Family; label: string }[] = [
  { key: "upper", label: "Upper body" },
  { key: "lower", label: "Lower body" },
  { key: "head", label: "Head" },
  { key: "feet", label: "Feet" },
  { key: "extras", label: "Drapes and accessories" },
];

export type CatalogItem = {
  key: string;
  label: string;
  genders: Gender[];
  family: Family;
  role: "main" | "sub";
  /** how an item name the office typed is recognised (spellings differ: Sharwani, Shervani...) */
  words: RegExp;
  /** its length must be shorter than the length of these kinds on the same customer */
  shorterThan?: string[];
  /** its length must be longer than the length of these kinds on the same customer */
  longerThan?: string[];
};

const M: Gender[] = ["men"];
const W: Gender[] = ["women"];
const B: Gender[] = ["men", "women"];
const LONG_COATS = ["sherwani", "achkan", "angrakha", "indowestern"];
const SHORT_COATS = ["princecoat", "jodhpuri", "blazer"];

// Order matters when a name is guessed: the first entry whose words match wins (so "Waistcoat" is not a "coat").
export const CATALOG: CatalogItem[] = [
  // ---- men, upper body
  { key: "sherwani", label: "Sherwani", genders: M, family: "upper", role: "main", words: /sh[ae]r+[wv][ae]ni/i },
  { key: "achkan", label: "Achkan", genders: M, family: "upper", role: "main", words: /achkan/i },
  { key: "jodhpuri", label: "Jodhpuri", genders: M, family: "upper", role: "main", words: /jodhpuri|bandh\s*gala/i },
  { key: "princecoat", label: "Prince coat", genders: M, family: "upper", role: "main", words: /prince\s*coat/i },
  { key: "indowestern", label: "Indo-western", genders: M, family: "upper", role: "main", words: /indo/i },
  { key: "angrakha", label: "Angrakha", genders: M, family: "upper", role: "main", words: /angrakha/i },
  { key: "waistcoat", label: "Waistcoat", genders: M, family: "upper", role: "sub", words: /waist\s*coat|\bvest\b|nehru/i, shorterThan: LONG_COATS },
  { key: "blazer", label: "Suit jacket", genders: M, family: "upper", role: "main", words: /tuxedo|blazer|\bsuit\b|jacket|\bcoat\b/i },
  { key: "kurta", label: "Kurta", genders: M, family: "upper", role: "sub", words: /kurt[ai]/i, shorterThan: LONG_COATS, longerThan: SHORT_COATS },
  { key: "shirt", label: "Shirt", genders: M, family: "upper", role: "sub", words: /shirt/i },
  // ---- women, upper body
  { key: "kameez", label: "Kameez", genders: W, family: "upper", role: "main", words: /kameez|kamiz|shirt/i },
  { key: "choli", label: "Choli / Blouse", genders: W, family: "upper", role: "main", words: /choli|blouse/i },
  { key: "frock", label: "Frock / Anarkali", genders: W, family: "upper", role: "main", words: /frock|anarkali|peshwas/i },
  { key: "maxi", label: "Maxi / Gown", genders: W, family: "upper", role: "main", words: /maxi|gown/i },
  { key: "kurti", label: "Kurti", genders: W, family: "upper", role: "sub", words: /kurt[ai]/i },
  { key: "koti", label: "Jacket / Koti", genders: W, family: "upper", role: "sub", words: /jacket|koti/i },
  { key: "inner", label: "Inner / Slip", genders: W, family: "upper", role: "sub", words: /\binner\b|\bslip\b|lining/i, shorterThan: ["kameez", "frock", "maxi"] },
  // ---- lower body
  { key: "churidar", label: "Churidar", genders: B, family: "lower", role: "sub", words: /ch[uo]+ridar/i, longerThan: ["trouser"] },
  { key: "shalwar", label: "Shalwar", genders: B, family: "lower", role: "sub", words: /shalwar|salwar/i },
  { key: "pajama", label: "Pajama", genders: M, family: "lower", role: "sub", words: /pa[jy]jama|pajama|pyjama/i },
  { key: "dhoti", label: "Dhoti", genders: M, family: "lower", role: "sub", words: /dhoti/i },
  { key: "patiala", label: "Patiala", genders: B, family: "lower", role: "sub", words: /patiala/i },
  { key: "lehenga", label: "Lehenga", genders: W, family: "lower", role: "main", words: /le?h[ae]nga/i },
  { key: "sharara", label: "Sharara", genders: W, family: "lower", role: "main", words: /sharara/i },
  { key: "gharara", label: "Gharara", genders: W, family: "lower", role: "main", words: /gharara/i },
  { key: "palazzo", label: "Palazzo", genders: W, family: "lower", role: "sub", words: /palazzo/i },
  { key: "petticoat", label: "Petticoat", genders: W, family: "lower", role: "sub", words: /petticoat/i, shorterThan: ["lehenga"] },
  { key: "trouser", label: "Trouser / Pants", genders: B, family: "lower", role: "main", words: /trouser|\bpants?\b|bottoms?/i },
  // ---- head
  { key: "pagri", label: "Pagri / Turban", genders: M, family: "head", role: "main", words: /pag\w*ri|pagdi|turban/i },
  { key: "kulla", label: "Kulla", genders: M, family: "head", role: "sub", words: /kulla/i },
  { key: "safa", label: "Safa", genders: M, family: "head", role: "sub", words: /\bsafa\b/i },
  { key: "sehra", label: "Sehra", genders: M, family: "head", role: "sub", words: /sehra/i },
  { key: "kalgi", label: "Kalgi", genders: M, family: "head", role: "sub", words: /kalgi/i },
  // ---- feet
  { key: "khussa", label: "Khussa", genders: B, family: "feet", role: "main", words: /khussa|mojari|curly/i },
  { key: "chappal", label: "Peshawari chappal", genders: M, family: "feet", role: "sub", words: /chappal|peshawari/i },
  { key: "heels", label: "Heels", genders: W, family: "feet", role: "sub", words: /heels?\b|sandal/i },
  { key: "shoes", label: "Shoes", genders: B, family: "feet", role: "sub", words: /shoes?\b/i },
  // ---- drapes and accessories
  { key: "shawl", label: "Shawl", genders: B, family: "extras", role: "main", words: /shawl/i },
  { key: "dupatta", label: "Dupatta", genders: W, family: "extras", role: "sub", words: /dupatta|veil/i },
  { key: "saree", label: "Saree", genders: W, family: "extras", role: "sub", words: /sar[ie]e?\b/i },
  { key: "stole", label: "Stole", genders: M, family: "extras", role: "sub", words: /stole/i },
  { key: "mala", label: "Mala", genders: M, family: "extras", role: "sub", words: /\bmala\b|necklace/i },
  { key: "jewellery", label: "Jewellery", genders: W, family: "extras", role: "sub", words: /jewel/i },
  { key: "clutch", label: "Clutch", genders: W, family: "extras", role: "sub", words: /clutch|potli/i },
  { key: "brooch", label: "Brooch", genders: M, family: "extras", role: "sub", words: /brooch/i },
  { key: "buttons", label: "Buttons", genders: M, family: "extras", role: "sub", words: /buttons?\b/i },
  { key: "pocketsquare", label: "Pocket square", genders: M, family: "extras", role: "sub", words: /pocket/i },
  { key: "belt", label: "Belt", genders: B, family: "extras", role: "sub", words: /\bbelt\b/i },
];

/** Stored on an item type when the office says "this is not one of them": it is never compared. */
export const KIND_NONE = "none";

export const catalogItem = (key: string | null | undefined): CatalogItem | null => CATALOG.find((c) => c.key === key) ?? null;

/** "Men", "Menswear", "Gents" -> men; "Women", "Ladies", "Bridal" -> women; anything else -> null (unclear). */
export function genderOfGroup(group: string | null | undefined): Gender | null {
  const g = (group ?? "").toLowerCase();
  if (/women|ladies|lady|bridal|bride|girl/.test(g)) return "women";
  if (/\bmen|gents|groom|boy/.test(g)) return "men";
  return null;
}

/** The catalog for one gender (everything when the gender is unclear). */
export const catalogFor = (gender: Gender | null): CatalogItem[] => (gender ? CATALOG.filter((c) => c.genders.includes(gender)) : CATALOG);

/** Which product an item name most likely is ("Sharwani" -> sherwani), looking at its group's gender first. */
export function guessKind(name: string, group?: string | null): CatalogItem | null {
  const gender = genderOfGroup(group);
  return catalogFor(gender).find((c) => c.words.test(name)) ?? (gender ? CATALOG.find((c) => c.words.test(name)) ?? null : null);
}

/** The kind an item type counts as: the one the office chose, "none" = not one of them, nothing chosen = guessed from its name. */
export function resolveKind(stored: string | null | undefined, name: string, group?: string | null): CatalogItem | null {
  if (stored === KIND_NONE) return null;
  return catalogItem(stored) ?? guessKind(name, group);
}

export type Suggestion = { key: string; label: string; role: "main" | "sub"; have: boolean };

/** What to offer when an item is added to a group: the products of its gender by family, ticked when the group already has one. */
export function suggestionsFor(group: string, existing: { name: string; kind?: string | null }[]): { family: string; items: Suggestion[] }[] {
  const have = new Set(existing.map((e) => resolveKind(e.kind, e.name, group)?.key).filter(Boolean));
  const list = catalogFor(genderOfGroup(group));
  return FAMILIES.map((f) => ({
    family: f.label,
    items: list.filter((c) => c.family === f.key).map((c) => ({ key: c.key, label: c.label, role: c.role, have: have.has(c.key) })),
  })).filter((f) => f.items.length > 0);
}
