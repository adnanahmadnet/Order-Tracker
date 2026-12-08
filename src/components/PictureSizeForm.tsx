"use client";

import { useState } from "react";
import { DEFAULT_SIZES, otherHeightMm, SIZE_FIELDS, type PictureSizes } from "@/lib/picture-sizes";
import { btnPrimary, btnSecondary } from "./ui";

/**
 * The printed picture sizes as four bars, with a sample order drawn to scale on A4 pages next to them, so the office
 * sees how big the pictures get (and how many pages they take) before pressing Save. Goes inside the form.
 */

type Kind = keyof PictureSizes;
const TINT: Record<Kind, { fill: string; edge: string }> = {
  ref: { fill: "#e4dcfb", edge: "#7a5ce0" },
  other: { fill: "#d6e8fb", edge: "#3f83d6" },
  field: { fill: "#d3f0e6", edge: "#2f9c78" },
  box: { fill: "#fde6cc", edge: "#d98324" },
};

// the sample page, in millimetres (A4, like the PDF)
const PAGE = { w: 210, h: 297, pad: 10 };
const WIDE = PAGE.w - 2 * PAGE.pad;
const HEAD = 34; // the boxed header, on every page
const ROOM = PAGE.h - 2 * PAGE.pad - HEAD - 5; // what is left under it
const GAP = 2;

type Pic = { kind: Kind; w: number; h: number };
type Block = { h: number; node: React.ReactNode };

const mm = (n: number) => `calc(var(--mm) * ${n})`;

/** A picture box: `across`/`up` is its shape (4:3 lying, 3:4 standing), never wider than `max`. */
const pic = (kind: Kind, h: number, lying: boolean, max = WIDE): Pic => ({ kind, h, w: Math.min(lying ? (h * 4) / 3 : (h * 3) / 4, max) });

/** Pictures side by side, onto the next row when they do not fit. */
function rows(pics: Pic[]): Pic[][] {
  const out: Pic[][] = [];
  let used = 0;
  for (const p of pics) {
    const last = out[out.length - 1];
    if (last && used + GAP + p.w <= WIDE) {
      last.push(p);
      used += GAP + p.w;
    } else {
      out.push([p]);
      used = p.w;
    }
  }
  return out;
}

function PicBox({ p }: { p: Pic }) {
  return (
    <div
      className="grid shrink-0 place-items-center overflow-hidden font-medium text-neutral-800"
      style={{ width: mm(p.w), height: mm(p.h), backgroundColor: TINT[p.kind].fill, border: `1px solid ${TINT[p.kind].edge}`, fontSize: mm(Math.min(6, p.h / 3)) }}
    >
      {p.h} mm
    </div>
  );
}

const picRow = (r: Pic[], key: string) => (
  <div key={key} className="flex" style={{ gap: mm(GAP), marginBottom: mm(GAP) }}>
    {r.map((p, i) => (
      <PicBox key={i} p={p} />
    ))}
  </div>
);

const line = (text: string, bold = false) => (
  <div className={`truncate border-b border-neutral-400 ${bold ? "font-bold uppercase" : ""}`} style={{ height: mm(bold ? 7 : 6), fontSize: mm(bold ? 3.6 : 4), lineHeight: mm(bold ? 7 : 6), marginBottom: mm(1) }}>
    {text}
  </div>
);

/** The sample order as blocks that are never cut in two, like the real printout. */
function blocks(s: PictureSizes): Block[] {
  const out: Block[] = [];
  out.push({ h: 7, node: line("Fabric: Silk") });

  const under = rows([pic("field", s.field, true), pic("field", s.field, true)]);
  under.forEach((r, i) =>
    out.push({
      h: (i === 0 ? 7 : 0) + s.field + GAP,
      node: (
        <>
          {i === 0 && line("Embroidery details: Gold border")}
          {picRow(r, "u")}
        </>
      ),
    }),
  );

  const cell = WIDE / 3;
  out.push({
    h: 8 + 12 + s.box + 4,
    node: (
      <>
        {line("Measurements", true)}
        <div className="flex border-l border-t border-black" style={{ marginBottom: mm(2) }}>
          {["Length", "Chest", "Waist"].map((name, i) => (
            <div key={name} className="border-b border-r border-black" style={{ width: mm(cell), padding: mm(1.5), height: mm(12 + s.box + 2) }}>
              <div style={{ fontSize: mm(3), lineHeight: mm(4) }}>{name}</div>
              <div className="font-bold" style={{ fontSize: mm(4.5), lineHeight: mm(6) }}>{42 - i * 4}</div>
              {i === 0 && <PicBox p={pic("box", s.box, true, cell - 4)} />}
            </div>
          ))}
        </div>
      </>
    ),
  });

  rows([pic("ref", s.ref, false), pic("ref", s.ref, false)]).forEach((r, i) =>
    out.push({
      h: (i === 0 ? 8 : 0) + s.ref + GAP,
      node: (
        <>
          {i === 0 && line("Pictures", true)}
          {picRow(r, "r")}
        </>
      ),
    }),
  );
  const other = otherHeightMm(2, s.other);
  rows([pic("other", other, false), pic("other", other, true)]).forEach((r) => out.push({ h: other + GAP, node: picRow(r, "o") }));
  return out;
}

/** Fill page after page; a block that does not fit moves whole to the next page. */
function pages(all: Block[]): Block[][] {
  const out: Block[][] = [[]];
  let used = 0;
  for (const b of all) {
    if (used > 0 && used + b.h > ROOM) {
      out.push([]);
      used = 0;
    }
    out[out.length - 1].push(b);
    used += b.h;
  }
  return out;
}

export function PictureSizeForm({ sizes }: { sizes: PictureSizes }) {
  const [s, setS] = useState(sizes);
  const sheets = pages(blocks(s));
  const changed = SIZE_FIELDS.some((f) => s[f.key] !== sizes[f.key]);
  const usual = SIZE_FIELDS.every((f) => s[f.key] === DEFAULT_SIZES[f.key]);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div className="space-y-5">
        {SIZE_FIELDS.map((f) => (
          <label key={f.key} className="block space-y-1">
            <span className="flex items-center gap-2 text-base font-medium text-ink">
              <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded" style={{ backgroundColor: TINT[f.key].fill, border: `1.5px solid ${TINT[f.key].edge}` }} />
              <span className="min-w-0 flex-1">{f.name}</span>
              <span className="tabular-nums">{s[f.key]} mm</span>
            </span>
            <input
              type="range"
              name={f.key}
              min={f.min}
              max={f.max}
              step={1}
              value={s[f.key]}
              aria-valuetext={`${s[f.key]} millimetres high`}
              onChange={(e) => setS((old) => ({ ...old, [f.key]: Number(e.target.value) }))}
              className="range range-primary w-full"
            />
            <span className="block text-sm text-muted">{f.hint}</span>
          </label>
        ))}
        <div className="flex flex-wrap gap-2">
          <button className={btnPrimary}>Save picture sizes</button>
          {!usual && (
            <button type="button" className={btnSecondary} onClick={() => setS({ ...DEFAULT_SIZES })}>
              Usual sizes
            </button>
          )}
        </div>
        {changed && <p className="text-sm font-medium text-ink">Not saved yet.</p>}
      </div>

      <div className="min-w-0 space-y-2" aria-label="Sample page">
        <p className="text-base font-medium text-ink">
          How it prints: this sample takes {sheets.length} page{sheets.length === 1 ? "" : "s"}
        </p>
        <p className="text-sm text-muted">A4 paper, drawn to scale. The coloured boxes are pictures.</p>
        <div className="flex flex-wrap gap-3" style={{ "--mm": "min(1.7px, 0.38vw)" } as React.CSSProperties}>
          {sheets.map((sheet, n) => (
            <div key={n} className="shrink-0 overflow-hidden border border-neutral-400 bg-white text-black shadow-sm" style={{ width: mm(PAGE.w), height: mm(PAGE.h), padding: mm(PAGE.pad) }}>
              <div className="border-2 border-black" style={{ height: mm(HEAD), marginBottom: mm(5), padding: mm(2) }}>
                <div style={{ fontSize: mm(3), lineHeight: mm(4) }}>ORDER #12</div>
                <div className="font-bold" style={{ fontSize: mm(6), lineHeight: mm(8) }}>Customer name</div>
                <div className="font-bold" style={{ fontSize: mm(7), lineHeight: mm(12) }}>Sherwani</div>
              </div>
              {sheet.map((b, i) => (
                <div key={i}>{b.node}</div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
