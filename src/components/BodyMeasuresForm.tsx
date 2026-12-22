"use client";

import { useState } from "react";
import { BODY_NAME_MAX, BODY_NOTE_MAX, BODY_NOTES_MAX, BODY_ROWS_MAX, BODY_TAG_MAX, BODY_TAGS_MAX, BODY_TYPES_MAX, type BodyCommentType, type BodyConfig } from "@/lib/body-measure";
import { Icon } from "./Icon";
import { btnPrimary, btnSecondary, input } from "./ui";

const ICON_BTN = "grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-rule bg-paper-2 text-ink-2 hover:border-accent/60 disabled:opacity-40";
const ADD_BTN = "inline-flex min-h-10 items-center gap-2 rounded-full border border-dashed border-accent/50 bg-accent-soft/50 px-4 text-sm font-semibold text-accent-deep hover:bg-accent-soft";

/**
 * The office's body measurement list (rename, add, remove, move up and down) and the notes that can be picked beside
 * a measurement. Everything is sent as one JSON value on Save.
 */
export function BodyMeasuresForm({
  config,
  custom,
  save,
  reset,
}: {
  config: BodyConfig;
  /** the office already changed the list (so "put back the usual list" has something to undo) */
  custom: boolean;
  save: (f: FormData) => Promise<void>;
  reset: (f: FormData) => Promise<void>;
}) {
  const [rows, setRows] = useState(config.rows);
  const [notes, setNotes] = useState(config.notes);
  const tags = config.tags; // the old general tags: no longer shown or used on the form, kept as they are
  const [comments, setComments] = useState<BodyCommentType[]>(config.comments);
  const setComment = (i: number, change: (c: BodyCommentType) => BodyCommentType) => setComments((all) => all.map((c, k) => (k === i ? change(c) : c)));
  const [asking, setAsking] = useState(false);
  const move = (i: number, by: number) =>
    setRows((all) => {
      const next = [...all];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });

  return (
    <div className="space-y-5">
      <section className="panel space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Measurements</h2>
          <p className="text-sm text-muted">Shown on a customer in this order. What customers already have stays.</p>
        </div>
        <ol className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {rows.map((r, i) => (
            <li key={i} className="flex items-center gap-1.5">
              <span className="w-6 shrink-0 text-end text-sm font-medium text-muted">{i + 1}</span>
              <input value={r} onChange={(e) => setRows((all) => all.map((x, k) => (k === i ? e.target.value : x)))} maxLength={BODY_NAME_MAX} placeholder="Name, e.g. Chest" aria-label={`Measurement ${i + 1}`} className={`${input} min-w-0 flex-1`} />
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${r || "it"} up`} className={ICON_BTN}>
                <Icon name="chevron" className="h-4 w-4 rotate-180" />
              </button>
              <button type="button" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${r || "it"} down`} className={ICON_BTN}>
                <Icon name="chevron" className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setRows((all) => all.filter((_, k) => k !== i))} aria-label={`Remove ${r || "it"}`} className={`${ICON_BTN} hover:border-bad/60`}>
                <Icon name="close" className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ol>
        {rows.length < BODY_ROWS_MAX && (
          <button type="button" onClick={() => setRows((all) => [...all, ""])} className={ADD_BTN}>
            <Icon name="plus" className="h-4 w-4 text-current" /> Add a measurement
          </button>
        )}
      </section>

      <section className="panel space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Notes to pick from</h2>
          <p className="text-sm text-muted">These show in the list beside every measurement.</p>
        </div>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {notes.map((n, i) => (
            <li key={i} className="flex items-center gap-1.5">
              <input value={n} onChange={(e) => setNotes((all) => all.map((x, k) => (k === i ? e.target.value : x)))} maxLength={BODY_NOTE_MAX} placeholder="e.g. Add 1 inch" aria-label={`Note ${i + 1}`} className={`${input} min-w-0 flex-1`} />
              <button type="button" onClick={() => setNotes((all) => all.filter((_, k) => k !== i))} aria-label={`Remove ${n || "it"}`} className={`${ICON_BTN} hover:border-bad/60`}>
                <Icon name="close" className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        {notes.length < BODY_NOTES_MAX && (
          <button type="button" onClick={() => setNotes((all) => [...all, ""])} className={ADD_BTN}>
            <Icon name="plus" className="h-4 w-4 text-current" /> Add a note
          </button>
        )}
      </section>

      <section className="panel space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Comments</h2>
          <p className="text-sm text-muted">Each comment shows on Front desk and on the customer with its own tags. Name it after an item, such as Sherwani.</p>
        </div>
        <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {comments.map((c, i) => (
            <li key={i} className="space-y-2.5 rounded-2xl border border-rule bg-paper-3/40 p-3">
              <div className="flex items-center gap-1.5">
                <input value={c.name} onChange={(e) => setComment(i, (x) => ({ ...x, name: e.target.value }))} maxLength={BODY_NAME_MAX} placeholder="Name, e.g. Sherwani" aria-label={`Comment ${i + 1}`} className={`${input} min-w-0 flex-1 font-semibold`} />
                <button type="button" onClick={() => setComments((all) => all.filter((_, k) => k !== i))} aria-label={`Remove comment ${c.name || i + 1}`} className={`${ICON_BTN} hover:border-bad/60`}>
                  <Icon name="close" className="h-4 w-4" />
                </button>
              </div>
              <p className="text-sm font-semibold text-ink-2">Its tags</p>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {c.tags.map((t, n) => (
                  <li key={n} className="flex items-center gap-1.5">
                    <input value={t} onChange={(e) => setComment(i, (x) => ({ ...x, tags: x.tags.map((y, k) => (k === n ? e.target.value : y)) }))} maxLength={BODY_TAG_MAX} placeholder="e.g. Long length" aria-label={`Tag ${n + 1} of ${c.name || "comment " + (i + 1)}`} className={`${input} min-w-0 flex-1`} />
                    <button type="button" onClick={() => setComment(i, (x) => ({ ...x, tags: x.tags.filter((_, k) => k !== n) }))} aria-label={`Remove tag ${t || n + 1}`} className={`${ICON_BTN} hover:border-bad/60`}>
                      <Icon name="close" className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
              {c.tags.length < BODY_TAGS_MAX && (
                <button type="button" onClick={() => setComment(i, (x) => ({ ...x, tags: [...x.tags, ""] }))} className={ADD_BTN}>
                  <Icon name="plus" className="h-4 w-4 text-current" /> Add a tag
                </button>
              )}
            </li>
          ))}
        </ul>
        {comments.length < BODY_TYPES_MAX && (
          <button type="button" onClick={() => setComments((all) => [...all, { name: "", tags: [] }])} className={ADD_BTN}>
            <Icon name="plus" className="h-4 w-4 text-current" /> Add a comment
          </button>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <form action={save}>
          <input type="hidden" name="config" value={JSON.stringify({ rows, notes, tags, comments })} readOnly />
          <button className={btnPrimary}>Save</button>
        </form>
        {custom &&
          (asking ? (
            <form action={reset} className="flex flex-wrap items-center gap-2 rounded-2xl border border-rule bg-paper-3/60 px-3 py-2">
              <span className="text-base">Put back the usual list and notes?</span>
              <button className={btnPrimary}>Yes, put back</button>
              <button type="button" onClick={() => setAsking(false)} className={btnSecondary}>
                No
              </button>
            </form>
          ) : (
            <button type="button" onClick={() => setAsking(true)} className={btnSecondary}>
              Put back the usual list
            </button>
          ))}
      </div>
    </div>
  );
}
