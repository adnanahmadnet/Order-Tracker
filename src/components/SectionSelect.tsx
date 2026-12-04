"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { addSectionAction, deleteSectionAction, renameSectionAction, type SectionsResult } from "@/app/admin/design-actions";
import { SECTIONS, SECTION_NAME_MAX, type Section, type SectionOption } from "@/lib/design-section";
import { Icon } from "./Icon";
import { input } from "./ui";

/** What the list is doing: typing a new name, renaming one section, or asking before a delete. */
type Doing = { kind: "add" } | { kind: "rename"; key: Section } | { kind: "delete"; key: Section } | null;

const round = "grid h-10 w-10 shrink-0 place-items-center rounded-full";
const tick = `${round} bg-ink text-white disabled:opacity-50`;
const cross = `${round} border border-rule-2 bg-white hover:border-ink`;
const builtIn = (key: Section) => SECTIONS.some((s) => s.key === key);

/** The name box with its tick and cross, for a new section or a new name. */
function NameBox({ value, onChange, onSave, onCancel, saving, label, saveLabel }: { value: string; onChange: (v: string) => void; onSave: () => void; onCancel: () => void; saving: boolean; label: string; saveLabel: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault(); // never sends the design form
            onSave();
          }
        }}
        maxLength={SECTION_NAME_MAX}
        placeholder="Section name"
        aria-label={label}
        autoFocus
        className={`${input} min-w-0 flex-1`}
      />
      <button type="button" onClick={onSave} disabled={saving} aria-label={saveLabel} className={tick}>
        <Icon name="check" className="h-5 w-5" />
      </button>
      <button type="button" onClick={onCancel} aria-label="Cancel" className={cross}>
        <Icon name="close" className="h-5 w-5" />
      </button>
    </div>
  );
}

/**
 * The Section box of a design: a dropdown of the sections with "Add section" under them, which turns into a name box
 * with a tick and a cross. A section the office added also has a pencil (rename) and a bin (delete, asked first; its
 * designs move to Mens). Each change is saved at once. The choice goes in the hidden "section" box.
 */
export function SectionSelect({ sections, value }: { sections: SectionOption[]; value: Section }) {
  const [now, setNow] = useState(value);
  const [changed, setChanged] = useState<SectionOption[] | null>(null); // the list after a change made here
  const [open, setOpen] = useState(false);
  const [doing, setDoing] = useState<Doing>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const busy = useRef(false); // set at once, so a double tap cannot send the same change twice
  const all = changed ?? sections;
  const label = all.find((s) => s.key === now)?.label ?? now;

  const start = (next: Doing, text = "") => {
    setDoing(next);
    setName(text);
    setError("");
  };

  const close = () => {
    setOpen(false);
    start(null);
  };

  // close the list when something else is pressed
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) {
        setOpen(false);
        setDoing(null);
        setName("");
        setError("");
      }
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const send = (change: () => Promise<SectionsResult>, then: (key: Section) => void) => {
    if (busy.current) return;
    busy.current = true;
    startSaving(async () => {
      let result: SectionsResult;
      try {
        result = await change();
      } catch {
        result = { error: "Could not save. Try again." }; // the connection dropped
      } finally {
        busy.current = false;
      }
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setChanged(result.sections);
      then(result.key);
    });
  };

  const add = () =>
    send(
      () => addSectionAction(name),
      (key) => {
        setNow(key); // a new section is chosen straight away
        close();
      },
    );
  const rename = (old: Section) =>
    send(
      () => renameSectionAction(old, name),
      (key) => {
        setNow((n) => (n === old ? key : n));
        start(null);
      },
    );
  const remove = (old: Section) =>
    send(
      () => deleteSectionAction(old),
      (key) => {
        setNow((n) => (n === old ? key : n));
        start(null);
      },
    );

  const nameProps = {
    value: name,
    onChange: (v: string) => {
      setName(v);
      setError("");
    },
    onCancel: () => start(null),
    saving,
  };

  const problem = error && (
    <p role="alert" className="mt-1 px-1 text-sm font-medium text-bad">
      {error}
    </p>
  );

  return (
    // not a <label>: a tap on its words would press the first button inside
    <div ref={box} className="relative" onKeyDown={(e) => e.key === "Escape" && close()}>
      <span className="mb-1 block text-base font-medium text-ink">Section</span>
      <input type="hidden" name="section" value={now} />
      <button type="button" onClick={() => (open ? close() : setOpen(true))} aria-expanded={open} aria-label={`Section: ${label}`} className={`${input} flex items-center justify-between gap-2 text-start`}>
        <span className="min-w-0 truncate">{label}</span>
        <Icon name="down" className="h-4 w-4 shrink-0" />
      </button>

      {open && (
        <div className="absolute inset-x-0 z-20 mt-1 rounded-2xl border border-rule bg-paper-2 p-2 shadow-lg">
          <ul className="max-h-60 overflow-auto">
            {all.map((s) => (
              <li key={s.key}>
                {doing?.kind === "rename" && doing.key === s.key ? (
                  <div className="py-1">
                    <NameBox {...nameProps} onSave={() => rename(s.key)} label={`New name for ${s.label}`} saveLabel="Save the new name" />
                    {problem}
                  </div>
                ) : doing?.kind === "delete" && doing.key === s.key ? (
                  <div className="rounded-xl bg-bad-soft p-2">
                    <div className="flex items-center gap-1.5">
                      <p className="min-w-0 flex-1 break-words text-sm font-medium">Delete {s.label}? Its designs move to Mens.</p>
                      <button type="button" onClick={() => remove(s.key)} disabled={saving} aria-label={`Yes, delete ${s.label}`} className={tick}>
                        <Icon name="check" className="h-5 w-5" />
                      </button>
                      <button type="button" onClick={() => start(null)} aria-label="Cancel" className={cross}>
                        <Icon name="close" className="h-5 w-5" />
                      </button>
                    </div>
                    {problem}
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-pressed={s.key === now}
                      onClick={() => {
                        setNow(s.key);
                        close();
                      }}
                      className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3 text-start text-base hover:bg-paper-3"
                    >
                      <span className="min-w-0 truncate">{s.label}</span>
                      {s.key === now && <Icon name="check" className="h-4 w-4 shrink-0" />}
                    </button>
                    {!builtIn(s.key) && (
                      <>
                        <button type="button" onClick={() => start({ kind: "rename", key: s.key }, s.label)} aria-label={`Rename ${s.label}`} className={`${round} text-muted hover:bg-paper-3 hover:text-ink`}>
                          <Icon name="pencil" className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => start({ kind: "delete", key: s.key })} aria-label={`Delete ${s.label}`} className={`${round} text-muted hover:bg-bad-soft hover:text-bad`}>
                          <Icon name="trash" className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-1 border-t border-rule pt-1">
            {doing?.kind === "add" ? (
              <>
                <NameBox {...nameProps} onSave={add} label="New section name" saveLabel="Add this section" />
                {problem}
              </>
            ) : (
              <button type="button" onClick={() => start({ kind: "add" })} className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-start text-base font-medium text-accent-deep hover:bg-accent-soft">
                <Icon name="plus" className="h-4 w-4" /> Add section
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
