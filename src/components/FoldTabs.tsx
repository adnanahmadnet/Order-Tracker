"use client";

import { useState } from "react";
import { Icon } from "./Icon";

/**
 * A row of small buttons; pressing one opens its panel under the row, pressing it again closes it.
 * Only one panel is open at a time, so a card stays short until something is needed (the Masters page).
 */
export function FoldTabs({ tabs, startOpen }: { tabs: { key: string; label: string; icon: string; danger?: boolean; content: React.ReactNode }[]; startOpen?: string }) {
  const [open, setOpen] = useState<string | null>(startOpen ?? null);
  const now = tabs.find((t) => t.key === open);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const on = t.key === open;
          return (
            <button
              key={t.key}
              type="button"
              aria-expanded={on}
              onClick={() => setOpen(on ? null : t.key)}
              className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors ${
                on ? "border-accent bg-accent-soft text-accent-deep" : `border-rule bg-paper-2 hover:border-accent/60 ${t.danger ? "text-bad" : "text-ink-2"}`
              }`}
            >
              <Icon name={on ? "close" : t.icon} className="h-4 w-4 text-current" />
              {t.label}
            </button>
          );
        })}
      </div>
      {now && <div className="rounded-2xl border border-rule bg-paper-3/50 p-4">{now.content}</div>}
    </div>
  );
}
