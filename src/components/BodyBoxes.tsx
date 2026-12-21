"use client";

import { useState } from "react";
import { BODY_VALUE_MAX, type BodyRow } from "@/lib/body-measure";
import { Icon } from "./Icon";
import { input, select } from "./ui";

/**
 * The customer's body measurements on the customer form: one line per measurement (its name, a box for the number
 * or words, a note picked from the office's list). Everything is optional. Closed, it is one "Add body measurements"
 * button; the boxes stay in the form while closed, so nothing typed is lost. Sent as b:<n>:name | v | n.
 */
export function BodyBoxes({ rows, notes, pick }: { rows: BodyRow[]; notes: string[]; pick: (name: string, initial: string | undefined) => string }) {
  const now = rows.map((r, i) => ({ name: r.name, value: pick(`b:${i}:v`, r.value), note: pick(`b:${i}:n`, r.note) }));
  const filled = now.filter((r) => r.value || r.note).length;
  const [open, setOpen] = useState(filled > 0);
  if (rows.length === 0) return null;
  return (
    <section className="overflow-hidden rounded-2xl border border-accent/25 bg-paper-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-start ${open ? "bg-accent-soft/50" : "hover:bg-accent-soft/40"}`}>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-white">
          <Icon name={open || filled ? "tape" : "plus"} className="h-5 w-5 text-white" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-tight">{open || filled ? "Body measurements" : "Add body measurements"}</span>
          <span className="block text-sm text-muted">{open ? "Fill in what you have. Pick a note if one is needed." : filled ? `${filled} filled in. Open to change them.` : "Optional. Opens the list of measurements."}</span>
        </span>
        {filled > 0 && <span className="shrink-0 rounded-full bg-ok-soft px-2.5 py-0.5 text-sm font-medium text-ok">{filled} filled</span>}
        <Icon name="chevron" className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <ul hidden={!open} className="divide-y divide-rule/60 border-t border-accent/20">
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
    </section>
  );
}
