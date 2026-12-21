"use client";

import { useEffect, useRef, useState } from "react";
import { btnPrimary, btnSecondary } from "@/components/ui";
import { Icon } from "@/components/Icon";

/** Everything typed in a form (and in another form it is saved with), as one text: tells whether anything changed. */
function fingerprint(form: HTMLFormElement, alsoWatch?: string): string {
  const parts: string[] = [];
  for (const [k, v] of new FormData(form)) if (k !== "existing" && typeof v === "string" && !k.startsWith("$")) parts.push(`${k}=${v}`);
  const other = alsoWatch ? document.getElementById(alsoWatch) : null;
  if (other instanceof HTMLFormElement) for (const [k, v] of new FormData(other)) if (typeof v === "string" && !k.startsWith("$")) parts.push(`+${k}=${v}`);
  return parts.join("\n");
}

/**
 * Put inside a form that changes an item form or its steps. When customers in progress use it and something was
 * changed, Save first asks: change those customers too, or keep them as they are? The answer travels with the form
 * as `existing` = "update" | "keep". Renders nothing when there is nobody to ask about (`count` 0) or the office
 * chose a standing answer on Settings (`ask` false).
 */
export function ExistingAsk({ count, ask, alsoWatch }: { count: number; ask: boolean; alsoWatch?: string }) {
  const answer = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const before = useRef("");
  const pass = useRef(false);
  const submitter = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const on = ask && count > 0;

  useEffect(() => {
    const form = answer.current?.form;
    if (!on || !form) return;
    before.current = fingerprint(form, alsoWatch);
    const onSubmit = (e: SubmitEvent) => {
      if (pass.current) {
        pass.current = false; // the answer is in: let this one through
        return;
      }
      if (fingerprint(form, alsoWatch) === before.current) return; // nothing was changed
      e.preventDefault();
      e.stopPropagation();
      submitter.current = e.submitter;
      setOpen(true);
      dialog.current?.showModal();
    };
    form.addEventListener("submit", onSubmit);
    return () => form.removeEventListener("submit", onSubmit);
  }, [on, alsoWatch]);

  if (!on) return null;

  const close = () => {
    dialog.current?.close();
    setOpen(false);
  };
  const choose = (value: "update" | "keep") => {
    const input = answer.current;
    if (!input?.form) return;
    input.value = value; // read at once by the submit below
    close();
    pass.current = true;
    input.form.requestSubmit(submitter.current instanceof HTMLButtonElement ? submitter.current : undefined);
  };

  return (
    <>
      <input ref={answer} type="hidden" name="existing" defaultValue="" />
      <dialog ref={dialog} onClose={() => setOpen(false)} className="m-auto w-[min(92vw,30rem)] rounded-2xl border border-rule-2 bg-white p-5 text-ink shadow-xl backdrop:bg-black/50">
        {open && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Icon name="customers" className="h-9 w-9 shrink-0" />
              <div className="min-w-0 flex-1 space-y-1">
                <h2 className="text-xl font-medium leading-snug">Change the saved orders too?</h2>
                <p className="text-base text-muted">
                  {count} item{count === 1 ? "" : "s"} of customers in progress use{count === 1 ? "s" : ""} this. Finished customers are never changed.
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <button type="button" onClick={() => choose("update")} className={`${btnPrimary} w-full`}>
                Yes, change them too
              </button>
              <button type="button" onClick={() => choose("keep")} className={`${btnSecondary} w-full`}>
                No, keep them as they are
              </button>
            </div>
            <p className="text-sm text-muted">New customers always get the new form. A removed box also removes its answer from changed orders.</p>
            <button type="button" onClick={close} className="link mx-auto flex min-h-11 items-center text-base font-medium">
              Cancel, do not save
            </button>
          </div>
        )}
      </dialog>
    </>
  );
}
