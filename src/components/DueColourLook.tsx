"use client";

import { createContext, useContext, useState, type FormEvent, type ReactNode } from "react";
import { heatParts, isPaintKey, isShadeKey, shadeVars, type Heat, type PaintKey, type ShadeKey } from "@/lib/colour";

const PaintNow = createContext<PaintKey>("both");

/**
 * Wraps the Due date colour form and its sample cards. Choosing a shade set, what is coloured, or switching Flashing
 * off changes the samples at once, before Save: the shade colours are set on this wrapper (the samples inherit them),
 * `heat-flash-off` stops their flashing (see globals.css) and the chosen paint reaches `DueColourSamples` through a
 * context. Nothing outside this wrapper is touched.
 */
export function DueColourLook({ flashOn, shades, paint, children }: { flashOn: boolean; shades: ShadeKey; paint: PaintKey; children: ReactNode }) {
  const [flash, setFlash] = useState(flashOn);
  const [shade, setShade] = useState<ShadeKey>(shades);
  const [painted, setPainted] = useState<PaintKey>(paint);

  function onChange(e: FormEvent<HTMLDivElement>) {
    const t = e.target as HTMLInputElement;
    if (t.name === "flashOn") setFlash(t.checked);
    if (t.name === "shades" && t.checked && isShadeKey(t.value)) setShade(t.value);
    if (t.name === "paint" && t.checked && isPaintKey(t.value)) setPainted(t.value);
  }

  return (
    <PaintNow.Provider value={painted}>
      <div onChange={onChange} style={shadeVars(shade)} className={`space-y-4 ${flash ? "" : "heat-flash-off"}`}>
        {children}
      </div>
    </PaintNow.Provider>
  );
}

export type DueSample = { days: number; label: string; date: string; heat: Heat | null };

/** The "How it looks" cards: each a small card with its date box, coloured where the chosen paint says. */
export function DueColourSamples({ samples }: { samples: DueSample[] }) {
  const paint = useContext(PaintNow);
  return (
    <ul className="grid grid-cols-1 gap-2 min-[340px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
      {samples.map((s) => {
        const heat = heatParts(s.heat && { ...s.heat, paint });
        return (
          <li key={s.days} style={heat.card.style} className={`space-y-2 rounded-2xl border border-rule-2 bg-white p-3 ${heat.card.className}`}>
            <p className="text-base font-medium">{s.label}</p>
            <p style={heat.box.style} className={`rounded-xl border px-2 py-1.5 text-sm ${heat.box.className || (heat.card.className ? "border-rule-2 bg-white" : "border-rule-2 bg-paper-2")}`}>
              {s.date}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
