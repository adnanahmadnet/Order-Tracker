import { bodyBoxes, bodyComments, type BodyComment, type BodyCommentType, type BodyConfig, type BodyRow, type CustomerBody } from "./body-measure";

/** What the Body measurements block of the customer form draws: the lines, the note and tag choices, and what is saved. */
export type BodyForm = { rows: BodyRow[]; notes: string[]; tagOptions: string[]; comments: BodyComment[]; /** the office's ready comments, each with its own tags: every one shows on the form */ commentTypes: BodyCommentType[]; /** names offered for a comment: the ready comments, then the office's item types */ commentNames: string[] };

/** The block for a customer: the office's list with what is saved. A tag saved on a comment that its list no longer has stays as a choice on that comment (BodyBoxes adds it). */
export function bodyFormOf(saved: CustomerBody | null | undefined, cfg: BodyConfig, commentNames: string[] = []): BodyForm {
  const comments = bodyComments(saved);
  const names = [...cfg.comments.map((c) => c.name), ...commentNames.filter((n) => !cfg.comments.some((c) => c.name.toLowerCase() === n.toLowerCase()))];
  return { rows: bodyBoxes(saved, cfg.rows), notes: cfg.notes, tagOptions: cfg.tags, comments, commentTypes: cfg.comments, commentNames: names };
}
