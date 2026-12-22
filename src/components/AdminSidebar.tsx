"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";
import { setLocal, useLocal } from "@/lib/use-local";
import { findCustomersAction, type FoundCustomer } from "@/app/admin/find-actions";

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
type Section = { key: string; icon: string; label: string; pages: Page[] };

// kept in this browser: the menu made small, the sections left open, the pinned pages
const MINI_KEY = "admin-sidebar-mini";
const OPEN_KEY = "admin-sidebar-open";
const PINS_KEY = "admin-sidebar-pins";
const list = (raw: string | null): string[] => {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};

// The menu's colours come from variables (globals.css; the theme on Settings can fill the menu with the dark colour).
const row = "flex min-h-11 items-center gap-3 rounded-xl px-2.5 text-base font-medium";
const idle = "text-[var(--sb-text)] hover:bg-[var(--sb-hover)]";
const lit = "bg-[var(--sb-active-bg)] text-[var(--sb-active-text)]";
const badgeCls = "inline-flex min-w-6 items-center justify-center rounded-full bg-accent px-2 py-0.5 text-sm font-medium text-white";

/**
 * One column with folding sections (the design the user chose on 21 Dec 2026): New customer and a Find box on top,
 * the pinned pages, Home, then Customers / Production / Follow up / Settings, each folding open and closed.
 * On a computer it can be made small (icons only); a section icon then shows its pages in a small pop-out.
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
  const router = useRouter();
  const is = (...prefixes: string[]) => prefixes.some((p) => (p === "/admin" ? path === "/admin" : path.startsWith(p)));

  const sections: Section[] = [
    {
      key: "customers",
      icon: "customers",
      label: "Customers",
      pages: [
        { href: "/admin/customers", icon: "customers", label: "Customers", match: ["/admin/customers", "/admin/orders"] },
        { href: "/admin/front-desk", icon: "clipboard", label: "Front desk", match: ["/admin/front-desk"], badge: counts.desk ?? 0 },
        { href: "/admin/contracts", icon: "pencil", label: "Order form", match: ["/admin/contract"] },
      ],
    },
    {
      key: "production",
      icon: "box",
      label: "Production",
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
      pages: [
        { href: "/admin/due-colours", icon: "clock", label: "Settings", match: ["/admin/due-colours"] },
        { href: "/admin/body-measurements", icon: "tape", label: "Body measurements", match: ["/admin/body-measurements"] },
        { href: "/admin/length-rules", icon: "tape", label: "Measurement rules", match: ["/admin/length-rules"] },
        { href: "/admin/studio", icon: "link", label: "Studio link", match: ["/admin/studio"] },
        { href: "/admin/change-password", icon: "lock", label: "Change password", match: ["/admin/change-password"] },
      ],
    },
  ];
  const home: Page = { href: "/admin", icon: "home", label: "Dashboard", match: ["/admin"] };
  const allPages = [home, ...sections.flatMap((s) => s.pages)];
  const current = sections.find((s) => s.pages.some((p) => is(...p.match)))?.key ?? "";
  const waiting = (s: Section) => s.pages.reduce((n, p) => n + (p.badge ?? 0), 0);

  // small = icons only (computer only; the phone drawer is always whole)
  const mini = useLocal(MINI_KEY) === "1";
  const setMini = (on: boolean) => setLocal(MINI_KEY, on ? "1" : null);

  // the sections left open; the section of the open page is open too, until it is folded on that page
  const stored = list(useLocal(OPEN_KEY));
  const [folded, setFolded] = useState<{ key: string; at: string } | null>(null);
  const isOpen = (key: string) => (stored.includes(key) || key === current) && !(folded?.key === key && folded.at === path);
  const toggle = (key: string) => {
    if (isOpen(key)) {
      setLocal(OPEN_KEY, JSON.stringify(stored.filter((k) => k !== key)));
      setFolded({ key, at: path });
    } else {
      setLocal(OPEN_KEY, JSON.stringify([...stored.filter((k) => k !== key), key]));
      setFolded(null);
    }
  };

  // pinned pages: a star on a page puts it in a list at the top
  const pins = list(useLocal(PINS_KEY));
  const pinned = pins.map((href) => allPages.find((p) => p.href === href)).filter((p): p is Page => !!p);
  const togglePin = (href: string) => setLocal(PINS_KEY, JSON.stringify(pins.includes(href) ? pins.filter((h) => h !== href) : [...pins, href]));

  // Find: pages by name at once, customers by name or order number from the server a moment after typing stops
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ q: string; rows: FoundCustomer[] }>({ q: "", rows: [] });
  const findBox = useRef<HTMLInputElement>(null);
  const q = query.trim().toLowerCase();
  useEffect(() => {
    if (q.length < 1) return;
    let stale = false;
    const timer = setTimeout(() => {
      findCustomersAction(q)
        .then((rows) => !stale && setFound({ q, rows }))
        .catch(() => !stale && setFound({ q, rows: [] }));
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [q]);
  const pageHits = q ? [...allPages, { href: "/admin/orders/new", icon: "plus", label: "New customer", match: [] }].filter((p) => p.label.toLowerCase().includes(q)) : [];
  const itemHits = q ? groups.flatMap((g) => g.categories.map((c) => ({ ...c, group: g.name }))).filter((c) => c.name.toLowerCase().includes(q)).slice(0, 5) : [];
  const customerHits = found.q === q ? found.rows : [];
  const go = (href: string) => {
    setQuery("");
    closeDrawer();
    router.push(href);
  };
  const firstHit = customerHits[0] ? `/admin/orders/${customerHits[0].id}` : (pageHits[0]?.href ?? (itemHits[0] ? `/admin/templates/${itemHits[0].templateId}` : ""));

  // small menu: the pages of a section in a pop-out beside its icon
  const [fly, setFly] = useState<{ key: string; top: number; left: number } | null>(null);
  const flyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showFly = (key: string, el: HTMLElement) => {
    if (flyTimer.current) clearTimeout(flyTimer.current);
    const r = el.getBoundingClientRect();
    setFly({ key, top: r.top, left: r.right + 10 });
  };
  const hideFlySoon = () => {
    if (flyTimer.current) clearTimeout(flyTimer.current);
    flyTimer.current = setTimeout(() => setFly(null), 180);
  };
  const keepFly = () => {
    if (flyTimer.current) clearTimeout(flyTimer.current);
  };
  const flySection = mini && fly ? sections.find((s) => s.key === fly.key) : null;
  const root = typeof document === "undefined" ? null : document.getElementById("office-root");

  const pageRow = (p: Page, opts: { pin?: boolean } = {}) => {
    const active = is(...p.match);
    const isPinned = pins.includes(p.href);
    return (
      <div key={p.href} className="group/row relative">
        <Link href={p.href} onClick={closeDrawer} aria-current={active ? "page" : undefined} className={`${row} ${active ? lit : idle} ${opts.pin === false ? "" : "pr-10"}`}>
          <Icon name={p.icon} className="h-5 w-5 shrink-0 !text-current" />
          <span className="min-w-0 flex-1 truncate">{p.label}</span>
          {(p.badge ?? 0) > 0 && <span className={badgeCls}>{p.badge}</span>}
        </Link>
        {opts.pin !== false && (
          <button
            type="button"
            onClick={() => togglePin(p.href)}
            aria-pressed={isPinned}
            title={isPinned ? "Take off the pinned list" : "Pin to the top"}
            aria-label={isPinned ? `Unpin ${p.label}` : `Pin ${p.label}`}
            className={`absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg ${active ? "text-[var(--sb-active-text)]" : "text-[var(--sb-muted)]"} ${isPinned ? "opacity-100" : "opacity-40 hover:opacity-100 focus-visible:opacity-100 lg:opacity-0 lg:group-hover/row:opacity-70"}`}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill={isPinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" aria-hidden>
              <path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" />
            </svg>
          </button>
        )}
      </div>
    );
  };

  const itemTypes = (
    <div className="mb-1 ml-5 mt-1 space-y-0.5 border-l border-[var(--sb-rule)] pl-3">
      {groups.map((g) => (
        <div key={g.id}>
          <p className="px-2 pt-1 text-xs font-medium uppercase tracking-wide text-[var(--sb-muted)]">{g.name}</p>
          {g.categories.map((c) => {
            const on = path === `/admin/templates/${c.templateId}`;
            return (
              <Link key={c.templateId} href={`/admin/templates/${c.templateId}`} onClick={closeDrawer} className={`flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm font-medium ${on ? lit : idle}`}>
                <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.colour }} />
                <span className="truncate">{c.name}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );

  const railBtn = (active: boolean) => `relative grid h-11 w-11 shrink-0 place-items-center rounded-xl ${active ? lit : idle}`;

  return (
    <aside className={`h-full w-72 bg-[var(--sb-bg)] text-[var(--sb-text)] print:hidden ${mini ? "lg:w-16" : ""}`}>
      {/* ---------- the whole menu ---------- */}
      <div className={`${mini ? "lg:hidden" : ""} flex h-full flex-col`}>
        <div className="flex items-center gap-2 px-3 pb-2 pt-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" aria-hidden className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-0.5" />
          <span className="min-w-0 flex-1 truncate font-display text-base font-medium leading-tight text-[var(--sb-strong)]">Custom Order Manager</span>
          <button type="button" onClick={() => setMini(true)} title="Make the menu small" aria-label="Make the menu small" className={`${railBtn(false)} hidden !h-9 !w-9 lg:grid`}>
            <Icon name="arrow" className="h-4 w-4 rotate-180 !text-current" />
          </button>
        </div>

        <div className="space-y-2 px-3 pb-3">
          <Link href="/admin/orders/new" onClick={closeDrawer} className="btn btn-primary h-auto min-h-11 w-full gap-2 text-base">
            <Icon name="plus" className="h-5 w-5 !text-current" /> New customer
          </Link>
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 !text-[var(--sb-muted)]" />
            <input
              ref={findBox}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && firstHit) go(firstHit);
                if (e.key === "Escape") setQuery("");
              }}
              placeholder="Find a page or customer"
              aria-label="Find a page or customer"
              className="h-10 w-full rounded-xl border border-[var(--sb-rule)] bg-[var(--sb-field)] pl-9 pr-3 text-base text-[var(--sb-strong)] placeholder:text-[var(--sb-muted)] focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 [scrollbar-width:none]" aria-label="Admin menu">
          {q ? (
            <div className="space-y-1" aria-live="polite">
              {customerHits.map((c) => (
                <button key={c.id} type="button" onClick={() => go(`/admin/orders/${c.id}`)} className={`${row} ${idle} w-full text-left`}>
                  <Icon name="customers" className="h-5 w-5 shrink-0 !text-current" />
                  <span className="min-w-0 flex-1 truncate normal-case">
                    <span className="text-[var(--sb-muted)]">{c.no}</span> {c.name}
                  </span>
                  {c.state && <span className="shrink-0 text-xs text-[var(--sb-muted)]">{c.state}</span>}
                </button>
              ))}
              {pageHits.map((p) => (
                <button key={p.href} type="button" onClick={() => go(p.href)} className={`${row} ${idle} w-full text-left`}>
                  <Icon name={p.icon} className="h-5 w-5 shrink-0 !text-current" />
                  <span className="min-w-0 flex-1 truncate">{p.label}</span>
                </button>
              ))}
              {itemHits.map((c) => (
                <button key={c.templateId} type="button" onClick={() => go(`/admin/templates/${c.templateId}`)} className={`${row} ${idle} w-full text-left`}>
                  <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.colour }} />
                  <span className="min-w-0 flex-1 truncate">
                    {c.name} <span className="text-[var(--sb-muted)]">in {c.group}</span>
                  </span>
                </button>
              ))}
              {customerHits.length + pageHits.length + itemHits.length === 0 && <p className="px-2 py-3 text-sm text-[var(--sb-muted)]">{found.q === q ? "Nothing found." : "Looking..."}</p>}
            </div>
          ) : (
            <div className="space-y-1">
              {pinned.length > 0 && (
                <div className="mb-2 space-y-1 border-b border-[var(--sb-rule)] pb-2">
                  <p className="px-2 text-xs font-medium uppercase tracking-wide text-[var(--sb-muted)]">Pinned</p>
                  {pinned.map((p) => pageRow(p))}
                </div>
              )}

              <div onDoubleClick={() => setMini(true)}>{pageRow(home, { pin: false })}</div>

              {sections.map((s) => {
                const open = isOpen(s.key);
                return (
                  <div key={s.key}>
                    <button
                      type="button"
                      onClick={() => toggle(s.key)}
                      onDoubleClick={() => setMini(true)}
                      aria-expanded={open}
                      className={`${row} w-full text-left ${s.key === current && !open ? "text-[var(--sb-strong)]" : ""} ${idle}`}
                    >
                      <Icon name={s.icon} className="h-5 w-5 shrink-0 !text-current" />
                      <span className="min-w-0 flex-1 truncate text-[var(--sb-strong)]">{s.label}</span>
                      {!open && waiting(s) > 0 && <span className={badgeCls}>{waiting(s)}</span>}
                      <Icon name="chevron" className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
                    </button>
                    {open && (
                      <div className="mb-1 ml-4 mt-0.5 space-y-0.5 border-l border-[var(--sb-rule)] pl-2">
                        {s.pages.map((p) => (
                          <div key={p.href}>
                            {pageRow(p)}
                            {p.href === "/admin/templates" && groups.length > 0 && itemTypes}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </nav>

        <form action={logout} className="border-t border-[var(--sb-rule)] p-3">
          <button className={`${row} ${idle} w-full`}>
            <Icon name="logout" className="h-5 w-5 shrink-0 !text-current" /> Log out
          </button>
        </form>
      </div>

      {/* ---------- the small menu: icons only (computer) ---------- */}
      {mini && (
        <div className="hidden h-full flex-col items-center gap-1.5 py-4 lg:flex">
          <button type="button" onClick={() => setMini(false)} title="Show the menu" aria-label="Show the menu" aria-expanded={false} className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-white p-0.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-full w-full object-contain" />
          </button>
          <Link href="/admin/orders/new" title="New customer" aria-label="New customer" className={railBtn(false)}>
            <Icon name="plus" className="h-5 w-5 !text-current" />
          </Link>
          <button
            type="button"
            title="Find"
            aria-label="Find a page or customer"
            onClick={() => {
              setMini(false);
              setTimeout(() => findBox.current?.focus(), 50);
            }}
            className={railBtn(false)}
          >
            <Icon name="search" className="h-5 w-5 !text-current" />
          </button>
          <Link href="/admin" title="Dashboard" aria-label="Dashboard" aria-current={is("/admin") ? "page" : undefined} className={railBtn(is("/admin"))}>
            <Icon name="home" className="h-5 w-5 !text-current" />
          </Link>
          {sections.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-label={s.label}
              aria-haspopup="menu"
              onMouseEnter={(e) => showFly(s.key, e.currentTarget)}
              onMouseLeave={hideFlySoon}
              onFocus={(e) => showFly(s.key, e.currentTarget)}
              onBlur={hideFlySoon}
              onClick={() => {
                setFly(null);
                if (!stored.includes(s.key)) setLocal(OPEN_KEY, JSON.stringify([...stored, s.key]));
                setFolded(null);
                setMini(false); // a section was asked for: show the whole menu on it
              }}
              className={railBtn(s.key === current)}
            >
              <Icon name={s.icon} className="h-5 w-5 !text-current" />
              {waiting(s) > 0 && <span aria-hidden className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--sb-bg)] bg-bad" />}
            </button>
          ))}
          <button type="button" onClick={() => setMini(false)} title="Show the menu" aria-label="Show the menu" className={`${railBtn(false)} mt-auto`}>
            <Icon name="arrow" className="h-5 w-5 !text-current" />
          </button>
          <form action={logout}>
            <button title="Log out" aria-label="Log out" className={railBtn(false)}>
              <Icon name="logout" className="h-5 w-5 !text-current" />
            </button>
          </form>
        </div>
      )}

      {flySection &&
        fly &&
        root &&
        createPortal(
          <div
            role="menu"
            aria-label={flySection.label}
            onMouseEnter={keepFly}
            onMouseLeave={hideFlySoon}
            style={{ top: Math.max(8, Math.min(fly.top, window.innerHeight - flySection.pages.length * 44 - 70)), left: fly.left }}
            className="fixed z-50 hidden w-60 rounded-2xl border border-rule bg-paper-2 p-2 text-ink shadow-xl lg:block print:!hidden"
          >
            <p className="px-2 pb-1 pt-1 text-sm font-medium text-muted">{flySection.label}</p>
            {flySection.pages.map((p) => {
              const active = is(...p.match);
              return (
                <Link key={p.href} href={p.href} role="menuitem" onClick={() => setFly(null)} className={`flex min-h-11 items-center gap-3 rounded-xl px-2.5 text-base font-medium ${active ? "bg-accent-soft text-accent-deep" : "text-ink-2 hover:bg-paper-3"}`}>
                  <Icon name={p.icon} className="h-5 w-5 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{p.label}</span>
                  {(p.badge ?? 0) > 0 && <span className={badgeCls}>{p.badge}</span>}
                </Link>
              );
            })}
          </div>,
          root,
        )}
    </aside>
  );
}
