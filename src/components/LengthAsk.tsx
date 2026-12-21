"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./Icon";
import { btnPrimary, btnSecondary } from "./ui";

/**
 * The length warning as a pop-up (21 Dec 2026; it was an orange box at the bottom of the form). Put inside the
 * customer form: it opens by itself when a save came back with lengths to check. "Change it" closes it (the boxes
 * stay marked); "Save anyway" presses the same button again (`intent`), which the form lets through because it
 * carries the lengths that were shown.
 */
export function LengthAsk({ lengths, intent }: { lengths: string[]; intent?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const holder = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const saveAnyway = () => {
    const form = holder.current?.closest("form");
    dialog.current?.close();
    if (!form) return;
    // the button that was pressed may sit outside the form (form="..."), so look it up among the form's own controls
    const again = intent ? Array.from(form.elements).find((el) => el instanceof HTMLButtonElement && el.name === "intent" && el.value === intent) : undefined;
    form.requestSubmit(again instanceof HTMLButtonElement ? again : undefined);
  };

  return (
    <>
      <span ref={holder} hidden />
      <dialog ref={dialog} aria-labelledby="length-ask-title" className="m-auto w-[min(92vw,32rem)] overflow-hidden rounded-3xl border border-rule-2 bg-white p-0 text-ink shadow-xl backdrop:bg-ink/50">
        <div className="flex items-start gap-3 bg-warning/15 px-5 py-4">
          <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white">
            <Icon name="alert" className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="length-ask-title" className="text-xl font-medium leading-snug">
              Check the measurement{lengths.length === 1 ? "" : "s"}
            </h2>
            <p className="text-sm text-ink-2">Nothing was saved yet.</p>
          </div>
        </div>
        <ul className="max-h-[50vh] space-y-2 overflow-y-auto px-5 py-4">
          {lengths.map((m) => (
            <li key={m} className="rounded-2xl border border-rule bg-paper px-4 py-3 text-base leading-snug">
              {m}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-end gap-2 border-t border-rule px-5 py-4">
          <button type="button" onClick={() => dialog.current?.close()} className={`${btnSecondary} min-w-0 flex-1 basis-36 sm:flex-none`} autoFocus>
            <Icon name="pencil" className="h-4 w-4" /> Change it
          </button>
          <button type="button" onClick={saveAnyway} className={`${btnPrimary} min-w-0 flex-1 basis-36 sm:flex-none`}>
            Save anyway
          </button>
        </div>
      </dialog>
    </>
  );
}
