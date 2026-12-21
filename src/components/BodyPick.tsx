"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

type Line = { name: string; value: string; note: string };

/** Puts a value into a box the form drew itself (not a React-kept one), and lets a growing text box resize. */
function fill(el: Element | RadioNodeList | null, value: string) {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
  const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * The round + beside a measurement box of an item: it lists the customer's body measurements as they are in the
 * form right now (saved or just typed), and picking one puts its number in this box and its note in the small note
 * box. Any body measurement can go in any box.
 */
export function BodyPick({ name, label }: { name: string; label: string }) {
  const [lines, setLines] = useState<Line[] | null>(null); // null = closed
  const wrap = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!lines) return;
    const away = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setLines(null);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setLines(null);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [lines]);

  function toggle() {
    if (lines) return setLines(null);
    const form = wrap.current?.closest("form");
    const out: Line[] = [];
    if (form) {
      const read = (n: string) => String(new FormData(form).get(n) ?? "").trim();
      for (let i = 0; i < 200; i++) {
        const nm = read(`b:${i}:name`);
        if (!nm) break;
        const line = { name: nm, value: read(`b:${i}:v`), note: read(`b:${i}:n`) };
        if (line.value || line.note) out.push(line);
      }
    }
    setLines(out);
  }

  function pick(l: Line) {
    const form = wrap.current?.closest("form");
    if (form) {
      if (l.value) fill(form.elements.namedItem(name), l.value);
      if (l.note) fill(form.elements.namedItem(`${name}__note`), l.note.slice(0, 40));
    }
    setLines(null);
  }

  return (
    <span ref={wrap} className="relative shrink-0">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={!!lines}
        aria-label={`Use a body measurement for ${label}`}
        title="Use a body measurement"
        className={`grid h-10 w-10 place-items-center rounded-full border ${lines ? "border-accent bg-accent text-white" : "border-accent/40 bg-accent-soft text-accent-deep hover:bg-accent hover:text-white"}`}
      >
        <Icon name={lines ? "close" : "plus"} className="h-4 w-4 text-current" />
      </button>
      {lines && (
        <span className="absolute end-0 top-full z-30 mt-1.5 block w-72 max-w-[80vw] overflow-hidden rounded-2xl border border-rule bg-paper-2 shadow-lg">
          <span className="block border-b border-rule/70 bg-accent-soft/50 px-3 py-2 text-sm font-semibold">Body measurements</span>
          {lines.length === 0 ? (
            <span className="block px-3 py-3 text-sm text-muted">None filled in yet. Open Body measurements below and fill them in.</span>
          ) : (
            <span className="block max-h-64 overflow-y-auto py-1">
              {lines.map((l) => (
                <button key={l.name} type="button" onClick={() => pick(l)} className="flex w-full items-baseline gap-2 px-3 py-2 text-start hover:bg-accent-soft/60">
                  <span className="min-w-0 flex-1 truncate text-base">{l.name}</span>
                  <span className="shrink-0 text-base font-semibold">{l.value}</span>
                  {l.note && <span className="shrink-0 rounded-full bg-paper-3 px-2 py-0.5 text-xs text-ink-2">{l.note}</span>}
                </button>
              ))}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
