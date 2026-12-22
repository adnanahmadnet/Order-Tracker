"use client";

import { useState } from "react";
import { BODY_COMMENT_MAX, BODY_COMMENTS_MAX, BODY_NAME_MAX, BODY_VALUE_MAX, formTags, type BodyComment } from "@/lib/body-measure";
import type { BodyForm } from "@/lib/body-form";
import { Icon } from "./Icon";
import { input, select } from "./ui";

/**
 * The customer's body measurements on the customer form: one line per measurement (its name, a box for the number
 * or words, a note picked from the office's list), then comments, each under a name of its own with its own tags to tick. Everything is optional.
 * Closed, it is one "Add body measurements" button; the boxes stay in the form while closed, so nothing typed is
 * lost. Sent as b:on, b:<n>:name | v | n, b:c:<n>:name | text | tag:<t>.
 */
export function BodyBoxes({ form, pick, startOpen = false }: { form: BodyForm; pick: (name: string, initial: string | undefined) => string; /** shown open from the start (the Front desk form) */ startOpen?: boolean }) {
  const { rows, notes } = form;
  const now = rows.map((r, i) => ({ name: r.name, value: pick(`b:${i}:v`, r.value), note: pick(`b:${i}:n`, r.note) }));
  const filled = now.filter((r) => r.value || r.note).length;
  const any = filled > 0 || form.comments.length > 0;
  // shown again after a warning: only what was ticked then counts (an unticked box sends nothing)
  const again = pick("b:on", "") === "1";
  const [open, setOpen] = useState(startOpen); // closed on the customer page, also when filled: the header says how many are
  // the comments: each has a name ("Sherwani") and its words. After a warning, what was typed then comes back.
  const [comments, setComments] = useState(() => {
    const typed: BodyComment[] = Array.from({ length: BODY_COMMENTS_MAX }, (_, i) => ({ name: pick(`b:c:${i}:name`, ""), text: pick(`b:c:${i}:text`, ""), tags: formTags((n) => pick(n, ""), i) })).filter((c) => c.name || c.text || c.tags?.length);
    const start = again ? typed : form.comments;
    return (start.length ? start : [{ name: "", text: "" } as BodyComment]).map((c, i) => ({ ...c, id: i }));
  });
  const [nextId, setNextId] = useState(comments.length);
  if (rows.length === 0) return null;
  return (
    <section className="overflow-hidden rounded-2xl border border-accent/25 bg-paper-2">
      <input type="hidden" name="b:on" value="1" />
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-start ${open ? "bg-accent-soft/50" : "hover:bg-accent-soft/40"}`}>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-white">
          <Icon name={open || any ? "tape" : "plus"} className="h-5 w-5 text-white" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-tight">{open || any ? "Body measurements" : "Add body measurements"}</span>
          <span className="block text-sm text-muted">{open ? "Fill in what you have. Pick a note if one is needed." : any ? "Open to see or change them." : "Optional. Opens the list of measurements."}</span>
        </span>
        {filled > 0 && <span className="shrink-0 rounded-full bg-ok-soft px-2.5 py-0.5 text-sm font-medium text-ok">{filled} filled</span>}
        <Icon name="chevron" className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <div hidden={!open} className="border-t border-accent/20">
        <ul className="divide-y divide-rule/60">
          {now.map((r, i) => (
            <li key={r.name} className="flex items-center gap-2 px-3 py-2 focus-within:bg-accent-soft/30 sm:gap-3 sm:px-4">
              <input type="hidden" name={`b:${i}:name`} value={r.name} />
              <span className="w-24 shrink-0 text-sm font-semibold leading-tight text-ink-2 sm:w-44 sm:text-base">{r.name}</span>
              <input name={`b:${i}:v`} defaultValue={r.value} maxLength={BODY_VALUE_MAX} placeholder="e.g. 40" aria-label={r.name} autoComplete="off" className={`${input} min-w-0 flex-1 sm:max-w-56`} />
              <select name={`b:${i}:n`} defaultValue={r.note} aria-label={`Note for ${r.name}`} className={`${select} min-w-0 flex-1 sm:max-w-72`}>
                <option value="">No note</option>
                {/* a note saved earlier that the list no longer has stays as a choice */}
                {r.note && !notes.includes(r.note) && <option value={r.note}>{r.note}</option>}
                {notes.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
        {/* the office's own words about the measurements, each comment with its own tags to tick */}
        <div className="space-y-3 border-t border-rule/60 bg-paper-3/40 px-3 py-4 sm:px-4">
          <div>
            <p className="flex items-center gap-2 text-base font-semibold">
              <Icon name="note" className="h-5 w-5" />
              Comments
            </p>
            <p className="text-sm text-muted">Name a comment after an item, such as Sherwani, and it goes on that item of the customer. Each comment has its own tags.</p>
          </div>
          <datalist id="body-comment-names">
            {form.commentNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <ul className="space-y-2.5">
            {comments.map((c, i) => (
              <li key={c.id} className="rounded-2xl border border-rule bg-paper-2 p-3">
                <div className="mb-2 flex items-center gap-2">
                  <input name={`b:c:${i}:name`} defaultValue={c.name} list="body-comment-names" maxLength={BODY_NAME_MAX} placeholder="Name, e.g. Sherwani" aria-label={`Name of comment ${i + 1}`} autoComplete="off" className={`${input} min-w-0 flex-1 font-semibold sm:max-w-72`} />
                  {comments.length > 1 && (
                    <button type="button" onClick={() => setComments((all) => all.filter((x) => x.id !== c.id))} aria-label={`Remove comment ${i + 1}`} className="ms-auto grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-rule bg-paper-2 hover:border-bad/60">
                      <Icon name="close" className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <textarea name={`b:c:${i}:text`} defaultValue={c.text} maxLength={BODY_COMMENT_MAX} rows={2} placeholder="Write the comment..." aria-label={`Comment ${i + 1}`} className="textarea w-full text-base" />
                {form.tagOptions.length > 0 && (
                  <div role="group" aria-label={`Tags of comment ${i + 1}`} className="mt-2 flex flex-wrap gap-1.5">
                    {form.tagOptions.map((t, n) => (
                      <label
                        key={t}
                        className="inline-flex min-h-8 cursor-pointer select-none items-center gap-1.5 rounded-full border border-rule bg-paper-2 px-2.5 text-sm font-medium text-ink-2 hover:border-accent/60 has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/50"
                      >
                        <input type="checkbox" name={`b:c:${i}:tag:${n}`} value={t} defaultChecked={c.tags?.includes(t)} className="peer sr-only" />
                        <Icon name="check" className="hidden h-3.5 w-3.5 text-white peer-checked:block" />
                        {t}
                      </label>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {comments.length < BODY_COMMENTS_MAX && (
            <button
              type="button"
              onClick={() => {
                setComments((all) => [...all, { id: nextId, name: "", text: "" }]);
                setNextId(nextId + 1);
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-dashed border-accent/50 bg-accent-soft/50 px-4 text-sm font-semibold text-accent-deep hover:bg-accent-soft"
            >
              <Icon name="plus" className="h-4 w-4 text-current" /> Add a comment
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
