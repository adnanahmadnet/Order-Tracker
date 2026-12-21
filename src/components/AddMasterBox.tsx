"use client";

import { useState } from "react";
import { Icon } from "./Icon";
import { TitleIcon, btnPrimary, btnSecondary, input } from "./ui";

/**
 * The Masters page header: the title on the left and a "+ Add master" button on the right (like "Add group").
 * Pressing it shows the form for a new master under the header; it starts open when there are no masters yet.
 */
export function AddMasterBox({ action, startOpen = false }: { action: (f: FormData) => Promise<void>; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <TitleIcon name="masters" />
          <h1 className="page-title">Masters</h1>
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={`${btnPrimary} shrink-0`}>
          <Icon name={open ? "close" : "plus"} className="h-4 w-4" /> {open ? "Close" : "Add master"}
        </button>
      </div>

      {open && (
        <form action={action} className="overflow-hidden rounded-2xl border border-accent/30 bg-paper-2">
          <div className="flex items-center gap-3 border-b border-accent/20 bg-accent-soft/60 px-5 py-4">
            <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-white">
              <Icon name="masters" className="h-5 w-5 text-white" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold leading-tight text-accent-deep">Add a master</h2>
              <p className="text-sm text-ink-2">He gets a personal link and a PIN code.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-x-4 gap-y-4 p-5 md:grid-cols-3">
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[0.8rem] font-semibold uppercase leading-5 tracking-wider text-ink-2">
                Name <span className="text-bad">*</span>
              </span>
              <input name="name" required autoFocus placeholder="e.g. Naseem" className={input} />
              <span className="mt-1 block text-sm text-muted">As you call him.</span>
            </label>
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[0.8rem] font-semibold uppercase leading-5 tracking-wider text-ink-2">
                PIN code <span className="text-bad">*</span>
              </span>
              <input name="pin" required placeholder="e.g. 1234A" className={input} />
              <span className="mt-1 block text-sm text-muted">Numbers and letters.</span>
            </label>
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[0.8rem] font-semibold uppercase leading-5 tracking-wider text-ink-2">WhatsApp number</span>
              <input name="whatsapp" inputMode="tel" placeholder="e.g. 923001234567" className={input} />
              <span className="mt-1 block text-sm text-muted">Optional. With the country code.</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-rule/70 bg-paper-3/40 px-5 py-3">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondary}>
              Cancel
            </button>
            <button className={btnPrimary}>
              <Icon name="plus" className="h-4 w-4" /> Add master
            </button>
          </div>
        </form>
      )}
    </>
  );
}
