"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { input } from "./ui";
import { sectionLabel } from "@/lib/design-section";

export type DesignOption = { id: number; name: string; photoIds: number[]; section?: string; price?: string };

/**
 * The "Design number" box of an item on the customer form (client request, 3 Dec 2026). Two separate ways:
 * - type a number: only the number is kept, typing never adds pictures; typing a number other than the chosen
 *   design's takes that design's pictures off (on Save; 4 Dec 2026, client: the old pictures still showed);
 * - "Choose existing": pick a design of the library (Product page). The number is put in the box and the design's
 *   pictures show under it at once, each with a cross; the ones left are copied onto the item when the form is saved
 *   (4 Dec 2026, client: no "Add the pictures?" question, a cross on each picture instead).
 * Hidden boxes: `pickName` (dsg:<key>) = the design whose pictures the item carries ("" = none); dsgskip:<key> = library
 * pictures of a newly chosen design that were crossed off; dsgdel:<key> = the item's saved design pictures crossed off.
 * Nothing changes until Save.
 */
export function DesignNumberSelect({
  name,
  value,
  designs,
  label,
  missing,
  pickName,
  picked = "",
  saved = "",
  savedPhotos = [],
  section = null,
  ownPhotos = [],
}: {
  name: string; // form field, "v:<item key>:<field key>"
  value: string;
  designs: DesignOption[];
  label: string;
  missing?: boolean;
  /** the hidden box with the design whose pictures the item should carry, "dsg:<item key>" */
  pickName: string;
  /** that design now (after a warning the form is shown again with what was chosen) */
  picked?: string;
  /** the design whose pictures are saved on the item already ("" = none) */
  saved?: string;
  /** the pictures that design put on the item (the item's own copies), shown under the box */
  savedPhotos?: number[];
  /** the item's own section (a Men item opens on Mens designs); null = all */
  section?: "men" | "women" | null;
  /** pictures the office added with the + of this box (saved), shown in the same row as the design's */
  ownPhotos?: number[];
}) {
  const [now, setNow] = useState(value);
  const [withPics, setWithPics] = useState(picked); // the design whose pictures go on the item, "" = none
  const [skip, setSkip] = useState<number[]>([]); // library pictures of the newly chosen design that were crossed off
  const [gone, setGone] = useState<number[]>([]); // the item's saved design pictures that were crossed off
  const [goneOwn, setGoneOwn] = useState<number[]>([]); // own saved pictures crossed off (removed on Save)
  const [fresh, setFresh] = useState(false); // picked from the list: its pictures are copied again on Save, also when it is the saved design
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState("");
  const [only, setOnly] = useState<string | null>(section); // one section, or All, in the list
  const box = useRef<HTMLDivElement>(null);
  const byId = (id: string) => designs.find((d) => String(d.id) === id);

  // close the list when something else is pressed
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const inSection = (d: DesignOption) => !only || (d.section ?? "men") === only;
  // Mens and Womens always; a section the office added shows once a design is in it
  const sections = [...new Set(["men", "women", ...designs.map((d) => d.section ?? "men")])];
  const shown = designs.filter((d) => inSection(d) && d.name.toLowerCase().includes(find.trim().toLowerCase()));
  /** one small picture with a cross that takes it off (on Save) */
  const thumb = (key: number, src: string, open: string, alt: string, off: () => void) => (
    <div key={key} className="relative h-14 w-14">
      <a href={open} target="_blank" rel="noreferrer" className="block h-full w-full overflow-hidden rounded-lg border border-rule bg-paper-3" aria-label={`Open a picture of ${alt}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="h-full w-full object-cover" />
      </a>
      <button
        type="button"
        aria-label={`Remove this picture of ${alt}`}
        onClick={off}
        className="absolute -end-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full border border-rule bg-white text-ink shadow-sm hover:bg-bad-soft hover:text-bad"
      >
        <Icon name="close" className="h-3 w-3" />
      </button>
    </div>
  );
  const keyOf = pickName.replace(/^dsg:/, "");

  const adding = withPics && (withPics !== saved || fresh) ? byId(withPics) : undefined; // chosen now, added on Save
  const keeping = withPics && withPics === saved && !fresh ? byId(withPics) ?? { id: Number(saved), name: "the design", photoIds: [] } : undefined;

  return (
    <div ref={box} className="relative space-y-2">
      <input type="hidden" name={pickName} value={withPics} />
      <input type="hidden" name={`dsgskip:${keyOf}`} value={adding ? skip.join(",") : ""} />
      <input type="hidden" name={`dsgdel:${keyOf}`} value={[...(keeping ? gone : []), ...goneOwn].join(",")} />
      <input type="hidden" name={`dsgfresh:${keyOf}`} value={adding ? "1" : ""} />
      <div className="flex flex-wrap gap-2">
        <input
          name={name}
          value={now}
          onChange={(e) => {
            const typed = e.target.value;
            setNow(typed);
            // another number typed: the chosen design's pictures no longer belong here and come off on Save
            const chosen = byId(withPics);
            if (withPics && (!chosen || chosen.name.trim().toLowerCase() !== typed.trim().toLowerCase())) {
              setWithPics("");
              setFresh(false);
            }
          }}
          placeholder="Type a number"
          autoComplete="off"
          className={`${input} min-w-0 flex-1 basis-40`}
          aria-label={label}
          aria-invalid={missing || undefined}
        />
        <button
          type="button"
          onClick={() => {
            setOpen((o) => !o);
            setFind("");
            setOnly(section);
          }}
          aria-expanded={open}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-accent-soft px-4 text-base font-medium text-accent-deep hover:brightness-95"
        >
          <Icon name="plus" className="h-4 w-4" />
          Choose existing
        </button>
      </div>

      {open && (
        <div data-design-list className="absolute inset-x-0 z-20 rounded-2xl border border-rule bg-paper-2 p-2 shadow-lg">
          <div role="group" aria-label="Section" className="mb-2 flex flex-wrap gap-1.5">
            {[[null, "All"] as const, ...sections.map((k) => [k, sectionLabel(k)] as const)].map(([key, label]) => (
              <button
                key={key ?? ""}
                type="button"
                aria-pressed={only === key}
                onClick={() => setOnly(key)}
                className={`inline-flex min-h-9 items-center rounded-full px-3 text-sm font-medium ${only === key ? "bg-ink text-white" : "border border-rule-2 bg-white hover:border-ink"}`}
              >
                {label} ({designs.filter((d) => !key || (d.section ?? "men") === key).length})
              </button>
            ))}
          </div>
          {designs.length > 6 && (
            <input
              value={find}
              onChange={(e) => setFind(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault(); // never sends the form
                if (e.key === "Escape") setOpen(false);
              }}
              placeholder="Find a design number"
              aria-label="Find a design number"
              autoFocus
              className={`${input} mb-2`}
            />
          )}
          <ul role="listbox" aria-label="Your designs" className="max-h-72 overflow-auto">
            {shown.length === 0 && <li className="px-3 py-2 text-base text-muted">{find.trim() ? "No design with that number." : "No designs in this section."}</li>}
            {shown.map((d) => (
              <li key={d.id} role="option" aria-selected={String(d.id) === withPics}>
                <button
                  type="button"
                  onClick={() => {
                    setNow(d.name);
                    setOpen(false);
                    setWithPics(d.photoIds.length > 0 || String(d.id) === saved ? String(d.id) : ""); // its pictures show at once, each with a cross
                    setSkip([]);
                    setGone([]);
                    setFresh(true);
                  }}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-start hover:bg-paper-3"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-paper-3 text-muted">
                    {d.photoIds[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/admin/designs/${d.photoIds[0]}?thumb=1`} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Icon name="designs" className="h-5 w-5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-base font-medium">{d.name}</span>
                  <span className="shrink-0 text-end text-sm text-muted">
                    {d.price && <span className="block font-medium text-ink-2">{d.price}</span>}
                    {d.photoIds.length} {d.photoIds.length === 1 ? "picture" : "pictures"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* the design's pictures and the box's own pictures, in one row */}
      {(() => {
        const lib = adding ? adding.photoIds.filter((pid) => !skip.includes(pid)) : [];
        const kept = keeping ? savedPhotos.filter((pid) => !gone.includes(pid)) : [];
        const own = ownPhotos.filter((pid) => !goneOwn.includes(pid));
        if (lib.length + kept.length + own.length === 0) return null;
        const title = now.trim() || label;
        return (
          <div className="flex flex-wrap gap-2">
            {lib.map((pid) => thumb(pid, `/api/admin/designs/${pid}?thumb=1`, `/api/admin/designs/${pid}`, title, () => setSkip((s) => [...s, pid])))}
            {kept.map((pid) => thumb(pid, `/api/admin/photos/${pid}?thumb=1`, `/api/admin/photos/${pid}`, title, () => setGone((g) => [...g, pid])))}
            {own.map((pid) => thumb(pid, `/api/admin/photos/${pid}?thumb=1`, `/api/admin/photos/${pid}`, title, () => setGoneOwn((g) => [...g, pid])))}
          </div>
        );
      })()}
    </div>
  );
}
