"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { isShadeKey, shadeVars, type ShadeKey } from "@/lib/colour";

/**
 * Wraps the Due date colour form and its sample cards. Choosing a shade set or switching Flashing off changes the
 * samples at once, before Save: the shade colours are set on this wrapper (the samples inherit them) and
 * `heat-flash-off` stops their flashing (see globals.css). Nothing outside this wrapper is touched.
 */
export function DueColourLook({ flashOn, shades, children }: { flashOn: boolean; shades: ShadeKey; children: ReactNode }) {
  const [flash, setFlash] = useState(flashOn);
  const [shade, setShade] = useState<ShadeKey>(shades);

  function onChange(e: FormEvent<HTMLDivElement>) {
    const t = e.target as HTMLInputElement;
    if (t.name === "flashOn") setFlash(t.checked);
    if (t.name === "shades" && t.checked && isShadeKey(t.value)) setShade(t.value);
  }

  return (
    <div onChange={onChange} style={shadeVars(shade)} className={`space-y-4 ${flash ? "" : "heat-flash-off"}`}>
      {children}
    </div>
  );
}
