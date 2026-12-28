"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { SETTINGS_PAGES } from "@/lib/settings-pages";

/** The tabs on top of every Settings page (they used to be six rows in the menu). */
export function SettingsNav() {
  const path = usePathname();
  return (
    <nav aria-label="Settings" className="-mx-1 mb-5 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] print:hidden">
      {SETTINGS_PAGES.map((p) => {
        const on = path.startsWith(p.href);
        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={on ? "page" : undefined}
            className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium ${on ? "border-accent bg-accent-soft text-accent-deep" : "border-rule bg-paper-2 text-ink-2 hover:border-accent/60"}`}
          >
            <Icon name={p.icon} className="h-4 w-4 !text-current" />
            {p.label}
          </Link>
        );
      })}
    </nav>
  );
}
