"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

/**
 * On a Front desk card: the workspace this person is in, as a small button that opens our own menu (like the one in
 * the office menu). A press on another workspace moves the person there. It sits next to the name and the menu opens downwards, inside the
 * card (the card cuts off what sticks out). `stuck` = this person cannot be moved; the menu then says why.
 */
export function WorkspaceMove({ id, here, others, stuck, action }: { id: number; here: string; others: { code: string; name: string }[]; stuck: boolean; action: (f: FormData) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const tile = (name: string, on: boolean) => (
    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-semibold ${on ? "bg-accent text-white" : "bg-paper-3 text-ink-2"}`}>{name.slice(0, 1).toUpperCase()}</span>
  );

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Move to another workspace"
        className={`flex min-h-11 items-center gap-2 rounded-full border bg-paper-2 ps-2.5 pe-3 text-sm font-medium hover:border-accent/60 ${open ? "border-accent ring-2 ring-accent/25" : "border-rule"}`}
      >
        {tile(here, true)}
        <span className="max-w-32 truncate">{here}</span>
        <Icon name="chevron" className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="menu" aria-label="Move to a workspace" className="absolute end-0 top-full z-20 mt-2 max-h-56 w-60 max-w-[80vw] overflow-y-auto rounded-2xl border border-rule bg-paper-2 p-1.5 text-ink shadow-xl">
          <p className="px-2.5 pb-1 pt-1.5 text-xs font-semibold uppercase tracking-wider text-muted">{stuck ? "Workspace" : "Move to"}</p>
          <p className="flex min-h-10 items-center gap-2.5 rounded-xl bg-accent-soft px-2.5 text-sm font-medium text-accent-deep">
            {tile(here, true)}
            <span className="min-w-0 flex-1 truncate">{here}</span>
            <span className="text-xs font-medium">Here now</span>
          </p>
          {stuck ? (
            <p className="px-2.5 py-2 text-sm text-muted">Stays here: a customer has items or was sent.</p>
          ) : (
            <form action={action}>
              <input type="hidden" name="id" value={id} />
              {others.map((w) => (
                <button key={w.code} name="to" value={w.code} role="menuitem" className="group mt-0.5 flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-sm font-medium text-ink-2 hover:bg-paper-3 hover:text-ink">
                  {tile(w.name, false)}
                  <span className="min-w-0 flex-1 truncate">{w.name}</span>
                  <Icon name="arrow" className="h-4 w-4 shrink-0 text-accent opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
                </button>
              ))}
            </form>
          )}
        </div>
      )}
    </div>
  );
}
