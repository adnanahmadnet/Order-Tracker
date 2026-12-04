/**
 * The text search of the plain lists (Customers, Finished, Shipments, Product, the master's History). No database import:
 * the pages pass in what each row can be found by, and the matching happens in memory (the lists are small).
 */

/** The search box's text, tidied: spaces trimmed, at most 100 characters; "" when there is nothing to search for. */
export function cleanQuery(q: string | string[] | undefined): string {
  const s = Array.isArray(q) ? q[0] : q;
  return (s ?? "").trim().replace(/\s+/g, " ").slice(0, 100);
}

/**
 * True when every word of the search is found in the row: inside one of its texts (any capitals), or as one of its order
 * numbers exactly, with or without "#" ("12" or "#12" finds order 12, not 112). An empty search finds every row.
 */
export function matchesQuery(q: string, row: { text: (string | null | undefined)[]; orderNumbers?: number[] }): boolean {
  const words = cleanQuery(q).toLowerCase().split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const texts = row.text.filter((t): t is string => !!t).map((t) => t.toLowerCase());
  const numbers = (row.orderNumbers ?? []).map(String);
  return words.every((w) => {
    const bare = w.replace(/^#/, "");
    if (bare && numbers.includes(bare)) return true;
    return texts.some((t) => t.includes(w));
  });
}
