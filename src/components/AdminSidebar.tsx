"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, iconHue } from "./Icon";

export type SidebarGroup = {
  id: number;
  name: string;
  categories: { templateId: number; name: string; colour: string }[];
};

type Counts = { photos: number; reminders: number; shipments: number; desk?: number; receiving?: number };

function closeDrawer() {
  // on a phone the menu is a slide-out drawer: close it after choosing a tab
  const box = document.getElementById("admin-nav") as HTMLInputElement | null;
  if (box) box.checked = false;
}

type Page = { href: string; icon: string; label: string; match: string[]; badge?: number };
type Section = { key: string; icon: string; label: string; hint: string; pages: Page[] };

/**
 * Two panels (design D, chosen by the user on 19 Dec 2026): a slim dark rail with one icon per section, and a light panel
 * beside it that lists the pages of the chosen section. Home is a plain link on the rail.
 */
export function AdminSidebar({
  groups,
  counts,
  logout,
}: {
  groups: SidebarGroup[];
  counts: Counts;
  logout: () => Promise<void>;
}) {
  const path = usePathname();
  const is = (...prefixes: string[]) => prefixes.some((p) => (p === "/admin" ? path === "/admin" : path.startsWith(p)));

  const sections: Section[] = [
    {
      key: "customers",
      icon: "customers",
      label: "Customers",
      hint: "Orders, sign-ins and contracts",
      pages: [
        { href: "/admin/customers", icon: "customers", label: "Customers", match: ["/admin/customers", "/admin/orders"] },
        { href: "/admin/front-desk", icon: "clipboard", label: "Front desk", match: ["/admin/front-desk"], badge: counts.desk ?? 0 },
        { href: "/admin/contracts", icon: "pencil", label: "Contracts", match: ["/admin/contract"] },
      ],
    },
    {
      key: "production",
      icon: "box",
      label: "Production",
      hint: "Items, steps and masters",
      pages: [
        { href: "/admin/ordered-items", icon: "box", label: "Ordered items", match: ["/admin/ordered-items"] },
        { href: "/live", icon: "clock", label: "Live board", match: [] },
        { href: "/admin/templates", icon: "categories", label: "Items", match: ["/admin/templates"] },
        { href: "/admin/workflows", icon: "note", label: "Steps", match: ["/admin/workflows"] },
        { href: "/admin/masters", icon: "masters", label: "Masters", match: ["/admin/masters"] },
        { href: "/admin/designs", icon: "designs", label: "Product", match: ["/admin/designs"] },
      ],
    },
    {
      key: "follow",
      icon: "reminders",
      label: "Follow up",
      hint: "What needs your attention",
      pages: [
        { href: "/admin/reminders", icon: "reminders", label: "Reminders", match: ["/admin/reminders"], badge: counts.reminders },
        { href: "/admin/shipments", icon: "shipments", label: "Shipments", match: ["/admin/shipments"], badge: counts.shipments },
        { href: "/admin/receiving", icon: "alert", label: "Issues Raised", match: ["/admin/receiving"], badge: counts.receiving ?? 0 },
        { href: "/admin/archive", icon: "finished", label: "Finished", match: ["/admin/archive"] },
      ],
    },
    {
      key: "settings",
      icon: "lock",
      label: "Settings",
      hint: "Colours, pictures and password",
      pages: [
        { href: "/admin/due-colours", icon: "clock", label: "Settings", match: ["/admin/due-colours"] },
        { href: "/admin/change-password", icon: "lock", label: "Change password", match: ["/admin/change-password"] },
      ],
    },
  ];

  // the section of the page that is open; the rail can show another one without leaving the page
  const current = sections.find((s) => s.pages.some((p) => is(...p.match)))?.key ?? "customers";
  const [picked, setPicked] = useState<{ key: string; at: string } | null>(null);
  const shown = picked && picked.at === path ? picked.key : current; // a new page shows its own section again
  const section = sections.find((s) => s.key === shown)!;
  const waiting = (s: Section) => s.pages.reduce((n, p) => n + (p.badge ?? 0), 0);

  const railBtn = (active: boolean) =>
    `relative grid h-11 w-11 place-items-center rounded-2xl ${active ? "bg-accent text-white" : "text-side-text hover:bg-side-2 hover:text-white"}`;

  return (
    <aside className="flex h-full w-72 print:hidden">
      {/* the rail: one icon per section */}
      <div className="flex w-16 shrink-0 flex-col items-center gap-2 bg-side py-4">
        <span aria-hidden className="mb-2 grid h-11 w-11 place-items-center rounded-2xl bg-accent text-white">
          <Icon name="scissors" className="h-5 w-5 !text-current" />
        </span>
        <Link href="/admin" onClick={closeDrawer} title="Home" aria-label="Home" aria-current={is("/admin") ? "page" : undefined} className={railBtn(is("/admin"))}>
          <Icon name="home" className="h-5 w-5 !text-current" />
        </Link>
        {sections.map((s) => {
          const active = s.key === shown && !is("/admin");
          return (
            <button key={s.key} type="button" title={s.label} aria-label={s.label} aria-pressed={s.key === shown} onClick={() => setPicked({ key: s.key, at: path })} className={railBtn(active || (s.key === shown && is("/admin") && picked !== null))}>
              <Icon name={s.icon} className="h-5 w-5 !text-current" />
              {waiting(s) > 0 && <span aria-hidden className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-side bg-bad" />}
            </button>
          );
        })}
        <form action={logout} className="mt-auto">
          <button title="Log out" aria-label="Log out" className={railBtn(false)}>
            <Icon name="logout" className="h-5 w-5 !text-current" />
          </button>
        </form>
      </div>

      {/* the pages of the chosen section */}
      <nav className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-paper-2 px-3 py-5 [scrollbar-width:none]" aria-label="Admin menu">
        <h2 className="px-2 text-xl font-medium leading-tight">{section.label}</h2>
        <p className="mb-4 px-2 text-sm text-muted">{section.hint}</p>
        <div className="flex flex-col gap-1">
          {section.pages.map((p) => {
            const active = is(...p.match);
            return (
              <div key={p.href}>
                <Link
                  href={p.href}
                  onClick={closeDrawer}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-12 items-center gap-3 rounded-2xl px-2 text-base font-medium ${active ? "bg-accent-soft text-accent-deep" : "text-ink-2 hover:bg-paper-3"}`}
                >
                  <span aria-hidden className={`ic-tile ${iconHue(p.icon)} grid h-9 w-9 shrink-0 place-items-center rounded-xl`}>
                    <Icon name={p.icon} className="h-[1.125rem] w-[1.125rem]" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{p.label}</span>
                  {(p.badge ?? 0) > 0 && <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-accent px-2 py-0.5 text-sm font-medium text-white">{p.badge}</span>}
                </Link>
                {/* Items: the item types, listed under it while that section is open */}
                {p.href === "/admin/templates" && groups.length > 0 && (
                  <div className="mb-1 ml-6 mt-1 space-y-0.5 border-l border-rule pl-3">
                    {groups.map((g) => (
                      <div key={g.id}>
                        <p className="px-2 pt-1 text-xs font-medium uppercase tracking-wide text-muted">{g.name}</p>
                        {g.categories.map((c) => {
                          const on = path === `/admin/templates/${c.templateId}`;
                          return (
                            <Link
                              key={c.templateId}
                              href={`/admin/templates/${c.templateId}`}
                              onClick={closeDrawer}
                              className={`flex min-h-9 items-center gap-2 rounded-xl px-2 text-sm font-medium ${on ? "bg-accent-soft text-accent-deep" : "text-ink-2 hover:bg-paper-3"}`}
                            >
                              <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.colour }} />
                              <span className="truncate">{c.name}</span>
                            </Link>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* what is waiting in this section */}
        {section.pages
          .filter((p) => (p.badge ?? 0) > 0)
          .map((p) => (
            <Link key={p.href} href={p.href} onClick={closeDrawer} className="mt-3 block rounded-2xl bg-paper-3/60 p-3 text-sm text-muted hover:bg-paper-3">
              <b className="block text-2xl font-medium text-ink">{p.badge}</b>
              waiting on {p.label}
            </Link>
          ))}
      </nav>
    </aside>
  );
}
