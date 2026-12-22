"use client";

import { useState } from "react";
import { BODY_COMMENT_MAX, BODY_COMMENTS_MAX, BODY_VALUE_MAX, formTags, tagsForComment, type BodyComment } from "@/lib/body-measure";
import type { BodyForm } from "@/lib/body-form";
import { Icon } from "./Icon";
import { input, select } from "./ui";

/**
 * The customer's body measurements and comments on the customer form, as TWO blocks that open and close on their own.
 *
 * Body measurements: one line per measurement (its name, a box for the number or words, a note picked from the
 * office's list). Comments: one card for each comment the office set up on Settings > Body measurements (its name, a
 * box for the words, and only its own tags to tick). A comment cannot be added, renamed or removed here: that is done
 * on Settings. A comment a customer already has under a name that is no longer set up still shows, so nothing is lost.
 *
 * Everything is optional, and the boxes stay in the form while a block is closed, so nothing typed is lost.
 * Sent as b:on, b:<n>:name | v | n, b:c:<n>:name | text | tag:<t>.
 */
export function BodyBoxes({ form, pick, startOpen = false }: { form: BodyForm; pick: (name: string, initial: string | undefined) => string; /** both blocks shown open from the start (the Front desk form) */ startOpen?: boolean }) {
  const { rows, notes } = form;
  const now = rows.map((r, i) => ({ name: r.name, value: pick(`b:${i}:v`, r.value), note: pick(`b:${i}:n`, r.note) }));
  const filled = now.filter((r) => r.value || r.note).length;
  // shown again after a warning: only what was ticked then counts (an unticked box sends nothing)
  const again = pick("b:on", "") === "1";
  const [open, setOpen] = useState(startOpen); // closed on the customer page, also when filled: the header says how many are
  const [openC, setOpenC] = useState(startOpen); // the comments open and close apart from the measurements
  // the comment cards: what the customer has (after a warning, what was typed then), then every set-up comment it does not have yet
  const [comments] = useState(() => {
    const typed: BodyComment[] = Array.from({ length: BODY_COMMENTS_MAX }, (_, i) => ({ name: pick(`b:c:${i}:name`, ""), text: pick(`b:c:${i}:text`, ""), tags: formTags((n) => pick(n, ""), i) })).filter((c) => c.name && (c.text || c.tags?.length));
    const have = (again ? typed : form.comments).filter((c) => c.text || c.tags?.length);
    const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
    // in the office's order; a customer's comment under a name that is not set up (any more) comes after them
    const ready: BodyComment[] = form.commentTypes.map((t) => have.find((c) => same(c.name, t.name)) ?? { name: t.name, text: "" });
    const other = have.filter((c) => !form.commentTypes.some((t) => same(t.name, c.name)));
    return [...ready, ...other].slice(0, BODY_COMMENTS_MAX);
  });
  const written = comments.filter((c) => c.text || c.tags?.length).length;
  if (rows.length === 0 && comments.length === 0) return null;

  const head = "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-start";
  return (
    <div className="space-y-4">
      <input type="hidden" name="b:on" value="1" />
      {rows.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-accent/25 bg-paper-2">
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${head} ${open ? "bg-accent-soft/50" : "hover:bg-accent-soft/40"}`}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-white">
              <Icon name={open || filled > 0 ? "tape" : "plus"} className="h-5 w-5 text-white" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold leading-tight">{open || filled > 0 ? "Body measurements" : "Add body measurements"}</span>
              <span className="block text-sm text-muted">{open ? "Fill in what you have. Pick a note if one is needed." : filled > 0 ? "Open to see or change them." : "Optional. Opens the list of measurements."}</span>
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
          </div>
        </section>
      )}

      {/* the comments: a block of its own. The cards come from Settings > Body measurements; none can be added here. */}
      {comments.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-accent/25 bg-paper-2">
          <button type="button" aria-expanded={openC} onClick={() => setOpenC(!openC)} className={`${head} ${openC ? "bg-accent-soft/50" : "hover:bg-accent-soft/40"}`}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-white">
              <Icon name="note" className="h-5 w-5 text-white" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold leading-tight">Comments</span>
              <span className="block text-sm text-muted">{openC ? "Write under a name and tick its tags. It goes on that item of the customer." : written > 0 ? "Open to see or change them." : "Optional. Opens the comments."}</span>
            </span>
            {written > 0 && <span className="shrink-0 rounded-full bg-ok-soft px-2.5 py-0.5 text-sm font-medium text-ok">{written} written</span>}
            <Icon name="chevron" className={`h-4 w-4 shrink-0 transition-transform ${openC ? "rotate-180" : ""}`} />
          </button>
          <div hidden={!openC} className="border-t border-accent/20 bg-paper-3/40 px-3 py-4 sm:px-4">
            <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
              {comments.map((c, i) => {
                // only its own tags (set up on Settings); a tag this customer's comment already has stays a choice
                const list = tagsForComment(c.name, form.commentTypes, []);
                const options = [...list, ...(c.tags ?? []).filter((t) => !list.includes(t))];
                return (
                  <li key={`${c.name}:${i}`} className="rounded-2xl border border-rule bg-paper-2 p-3">
                    <input type="hidden" name={`b:c:${i}:name`} value={c.name} />
                    <p className="mb-2 flex items-center gap-2 text-base font-semibold">
                      <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-sm font-semibold uppercase text-accent-deep">
                        {c.name.charAt(0)}
                      </span>
                      <span className="min-w-0 break-words">{c.name}</span>
                    </p>
                    <textarea name={`b:c:${i}:text`} defaultValue={c.text} maxLength={BODY_COMMENT_MAX} rows={2} placeholder={`Comment for ${c.name}...`} aria-label={`Comment for ${c.name}`} className="textarea w-full text-base" />
                    {options.length > 0 && (
                      <div role="group" aria-label={`Tags of ${c.name}`} className="mt-2 flex flex-wrap gap-1.5">
                        {options.map((t, n) => (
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
                );
              })}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
