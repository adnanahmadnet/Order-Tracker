"use client";

import { useState } from "react";
import { Icon } from "./Icon";
import { btnDanger, btnPrimary, btnSecondary, input } from "./ui";
import { WorkspaceCopy, type OtherSpace } from "./WorkspaceCopy";

type Act = (f: FormData) => Promise<void>;

/**
 * The top of one group card on the Items page: its colour tile, name and item count, and an "Edit group" button
 * that opens the rename, copy and delete tools under it (they used to be always on the page).
 */
export function ItemGroupHead({ id, name, colour, count, update, copy, remove, others = [], share }: { id: number; name: string; colour: string; count: number; update: Act; copy: Act; remove: Act; others?: OtherSpace[]; share?: Act }) {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState(false);
  return (
    <>
      <div className="flex items-center gap-3 border-b border-rule bg-paper px-4 py-3">
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-lg font-semibold text-white" style={{ background: colour }}>
          {name.trim().charAt(0).toUpperCase() || "?"}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-xl font-medium leading-tight">{name}</h2>
          <p className="text-sm text-muted">{count === 0 ? "No items yet" : `${count} item${count === 1 ? "" : "s"}`}</p>
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={`${btnSecondary} shrink-0`}>
          <Icon name={open ? "close" : "pencil"} className="h-4 w-4" /> {open ? "Close" : "Edit group"}
        </button>
      </div>

      {open && (
        <div className="space-y-3 border-b border-rule bg-paper-3/40 px-4 py-4">
          <form action={update} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="id" value={id} />
            <input name="name" defaultValue={name} required className={`${input} min-w-0 flex-1 basis-40`} aria-label="Group name" />
            <input type="color" name="colour" defaultValue={colour} className="h-11 w-14 shrink-0 cursor-pointer rounded-full border border-rule-2 bg-paper-2 p-1" aria-label="Colour" />
            <button className={btnPrimary}>Save</button>
          </form>
          <div className="flex flex-wrap items-center gap-2">
            <form action={copy}>
              <input type="hidden" name="id" value={id} />
              <button className={btnSecondary} title={`Makes "${name} copy"`}>
                <Icon name="copy" className="h-4 w-4" /> Copy group with its items
              </button>
            </form>
            {share && count > 0 && <WorkspaceCopy group={id} others={others} action={share} label="Copy all items" />}
            {!ask ? (
              <button type="button" onClick={() => setAsk(true)} className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-base font-medium text-bad hover:bg-bad-soft">
                <Icon name="trash" className="h-4 w-4" /> Delete group
              </button>
            ) : (
              <form action={remove} className="flex w-full flex-wrap items-center gap-2 rounded-2xl border border-bad/30 bg-bad-soft p-3">
                <input type="hidden" name="id" value={id} />
                <p className="min-w-0 flex-1 basis-56 text-base">Delete {name} with its items and forms? Existing orders are not changed.</p>
                <button className={btnDanger}>Yes, delete</button>
                <button type="button" onClick={() => setAsk(false)} className={btnSecondary}>
                  No
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
