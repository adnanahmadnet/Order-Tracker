import { bodyBoxes, bodyComments, type BodyComment, type BodyConfig, type BodyRow, type CustomerBody } from "./body-measure";

/** What the Body measurements block of the customer form draws: the lines, the note and tag choices, and what is saved. */
export type BodyForm = { rows: BodyRow[]; notes: string[]; tagOptions: string[]; comments: BodyComment[]; tags: string[]; /** names offered for a comment: the office's item types */ commentNames: string[] };

/** The block for a customer: the office's list with what is saved. A saved tag the list no longer has stays as a choice. */
export function bodyFormOf(saved: CustomerBody | null | undefined, cfg: BodyConfig, commentNames: string[] = []): BodyForm {
  const tags = saved?.tags ?? [];
  return { rows: bodyBoxes(saved, cfg.rows), notes: cfg.notes, tagOptions: [...cfg.tags, ...tags.filter((t) => !cfg.tags.includes(t))], comments: bodyComments(saved), tags, commentNames };
}
