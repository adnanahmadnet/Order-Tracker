"use client";

import { useState } from "react";

/**
 * A button that asks first: the first press opens a small box with the question, "Yes" (the children: a form with its
 * own submit button) and "No". Used for Mark complete and Cancel order on a customer's page.
 */
export function AskFirst({ label, question, className, children }: { label: string; question: string; className: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="w-full basis-full space-y-3 rounded-2xl border border-rule bg-paper-3 p-4 text-base">
      <p>{question}</p>
      <div className="flex flex-wrap gap-3">
        {children}
        <button type="button" className="inline-flex min-h-11 items-center rounded-full px-4 font-medium hover:bg-paper-2" onClick={() => setOpen(false)}>
          No
        </button>
      </div>
    </div>
  );
}
