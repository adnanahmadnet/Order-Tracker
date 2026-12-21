"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { input } from "./ui";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const WIDTH = 304; // the calendar's width in px
const HEIGHT = 372; // about how tall it is, to decide whether it opens above the box

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** "2026-11-19" as year, month (0 to 11) and day; null when it is not a date. */
function parts(value: string): { y: number; m: number; d: number } | null {
  const hit = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!hit) return null;
  const [y, m, d] = [Number(hit[1]), Number(hit[2]) - 1, Number(hit[3])];
  const date = new Date(y, m, d);
  return date.getFullYear() === y && date.getMonth() === m && date.getDate() === d ? { y, m, d } : null;
}

/** "Thu, 19 Nov 2026" */
function words(value: string): string {
  const p = parts(value);
  if (!p) return "";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(p.y, p.m, p.d).getDay()];
  return `${day}, ${p.d} ${MONTHS[p.m].slice(0, 3)} ${p.y}`;
}

/**
 * A date box with our own calendar (the browser's own cannot be styled). It sends the date under `name`
 * as YYYY-MM-DD, like <input type="date"> did. The calendar is drawn fixed on the screen, so a card that
 * hides its overflow cannot cut it off.
 */
export function DateInput({
  name,
  defaultValue = "",
  required = false,
  className = "",
  invalid = false,
  label,
}: {
  name: string;
  defaultValue?: string;
  required?: boolean;
  /** extra classes for the box (the red look of an overdue date) */
  className?: string;
  invalid?: boolean;
  /** read out when the box has no visible name of its own */
  label?: string;
}) {
  const [value, setValue] = useState(parts(defaultValue) ? defaultValue : "");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({ y: 2026, m: 0 });
  const [today, setToday] = useState("");
  const [place, setPlace] = useState({ left: 0, top: 0 });
  const box = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);

  function show() {
    const now = new Date();
    const t = iso(now.getFullYear(), now.getMonth(), now.getDate());
    const at = parts(value) ?? parts(t)!;
    setToday(t);
    setView({ y: at.y, m: at.m });
    const r = box.current!.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, window.innerWidth - WIDTH - 8));
    const below = r.bottom + 6;
    // not enough room under the box: open above it
    const top = below + HEIGHT > window.innerHeight && r.top - HEIGHT - 6 > 0 ? r.top - HEIGHT - 6 : below;
    setPlace({ left, top });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !box.current?.contains(t)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        box.current?.focus();
      }
    };
    // the calendar is fixed on the screen: when the page moves under it, close it
    const moved = (e: Event) => {
      if (!pop.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", moved, true);
    window.addEventListener("resize", moved);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", moved, true);
      window.removeEventListener("resize", moved);
    };
  }, [open]);

  function choose(v: string) {
    setValue(v);
    setOpen(false);
    box.current?.focus();
  }

  function step(by: number) {
    setView((v) => {
      const d = new Date(v.y, v.m + by, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }

  // six weeks, starting on the Sunday on or before the 1st
  const first = new Date(view.y, view.m, 1).getDay();
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(view.y, view.m, 1 - first + i);
    return { v: iso(d.getFullYear(), d.getMonth(), d.getDate()), d: d.getDate(), inMonth: d.getMonth() === view.m };
  });
  const nav = "grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-accent-soft hover:text-accent-deep";

  return (
    <span className="relative block">
      <button
        ref={box}
        type="button"
        onClick={() => (open ? setOpen(false) : show())}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label ? `${label}: ${words(value) || "no date"}` : undefined}
        className={`${input} flex cursor-pointer items-center justify-between gap-2 text-start ${open ? "!border-accent" : ""} ${invalid ? "!border-bad" : ""} ${className}`}
      >
        <span className={value ? "" : "text-muted"}>{words(value) || "Pick a date"}</span>
        <Icon name="calendar" className="h-5 w-5 shrink-0 text-accent-deep" />
      </button>
      {/* the real value; it keeps the browser's "fill in this field" message for a date that is needed */}
      <input
        name={name}
        value={value}
        onChange={() => {}}
        onFocus={() => box.current?.focus()}
        required={required}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full opacity-0"
      />
      {open && (
        <span
          ref={pop}
          role="dialog"
          aria-label="Pick a date"
          // inside a <label> a click on empty space would press the box again and close the calendar
          onClick={(e) => e.preventDefault()}
          style={{ left: place.left, top: place.top, width: WIDTH }}
          className="fixed z-50 block max-w-[calc(100vw-1rem)] rounded-2xl border border-rule bg-paper-2 p-3 text-ink shadow-xl"
        >
          <span className="flex items-center justify-between gap-2 pb-2">
            <button type="button" onClick={() => step(-1)} aria-label="Month before" className={nav}>
              <Icon name="chevron" className="h-5 w-5 rotate-90" />
            </button>
            <span className="text-base font-semibold" aria-live="polite">
              {MONTHS[view.m]} {view.y}
            </span>
            <button type="button" onClick={() => step(1)} aria-label="Next month" className={nav}>
              <Icon name="chevron" className="h-5 w-5 -rotate-90" />
            </button>
          </span>
          <span className="grid grid-cols-7 text-center">
            {DAYS.map((d) => (
              <span key={d} className="pb-1 text-xs font-semibold uppercase tracking-wide text-muted">
                {d}
              </span>
            ))}
            {cells.map((c) => {
              const picked = c.v === value;
              const isToday = c.v === today;
              return (
                <button
                  key={c.v}
                  type="button"
                  onClick={() => choose(c.v)}
                  aria-label={words(c.v)}
                  aria-pressed={picked}
                  className={`mx-auto grid h-10 w-10 place-items-center rounded-full text-base ${
                    picked
                      ? "bg-accent font-semibold text-white"
                      : `${isToday ? "font-semibold text-accent-deep ring-1 ring-inset ring-accent" : c.inMonth ? "text-ink" : "text-muted/60"} hover:bg-accent-soft hover:text-accent-deep`
                  }`}
                >
                  {c.d}
                </button>
              );
            })}
          </span>
          <span className="mt-2 flex items-center justify-between border-t border-rule/70 pt-2">
            {required ? (
              <span />
            ) : (
              <button type="button" onClick={() => choose("")} className="rounded-full px-3 py-1.5 text-sm font-medium text-ink-2 hover:bg-paper-3">
                Clear
              </button>
            )}
            <button type="button" onClick={() => choose(today)} className="rounded-full bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent-deep hover:bg-accent hover:text-white">
              Today
            </button>
          </span>
        </span>
      )}
    </span>
  );
}
