"use client";

import { useEffect } from "react";
import { DEFAULT_THEME, SIZES, THEMES, THEME_KEY, applyTheme, parseTheme, type OfficeTheme } from "@/lib/office-theme";
import { useLocal } from "@/lib/use-local";
import { Icon } from "@/components/Icon";
import { btnPrimary, btnSecondary, input } from "@/components/ui";

/** Puts this browser's theme on the office pages (also after signing in, when the start-up script did not run). */
export function OfficeThemeBoot() {
  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(THEME_KEY);
    } catch {
      raw = null;
    }
    if (raw) applyTheme(parseTheme(raw), false);
  }, []);
  return null;
}

/** A choice shown as a small picture with its name under it; the chosen one has the accent border and a tick. */
function Tile({ on, label, onClick, children }: { on: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex cursor-pointer flex-col gap-2 rounded-2xl border p-2.5 text-left transition-colors ${on ? "border-accent bg-accent-soft ring-1 ring-accent/40" : "border-rule bg-paper-2 hover:border-accent/60"}`}>
      <span aria-hidden className="block h-16 w-full">
        {children}
      </span>
      <span className={`flex items-center gap-1.5 text-base font-medium ${on ? "text-accent-deep" : ""}`}>
        <span aria-hidden className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${on ? "border-accent bg-accent text-white" : "border-rule-2"}`}>
          {on && <Icon name="check" className="h-3 w-3 text-current" />}
        </span>
        {label}
      </span>
    </button>
  );
}

const swatch = "h-11 w-14 shrink-0 cursor-pointer rounded-xl border border-rule-2 bg-paper-2 p-1";

/** Settings > Theme: a ready-made look, the office's own two colours, a light or filled menu, and dark mode. Changes show at once. */
export function ThemeSettings() {
  const raw = useLocal(THEME_KEY);
  const theme = parseTheme(raw);
  const set = (patch: Partial<OfficeTheme>) => applyTheme({ ...theme, ...patch });
  const choice = "flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2 text-left text-base font-medium";

  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="text-base font-medium">Ready-made</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {THEMES.map((t) => {
            const on = theme.preset === t.key;
            return (
              <button key={t.key} type="button" aria-pressed={on} onClick={() => set({ preset: t.key, accent: t.accent, side: t.side })} className={`${choice} ${on ? "border-accent bg-accent-soft text-accent-deep" : "border-rule bg-paper-2 hover:bg-paper-3"}`}>
                <span aria-hidden className="flex h-7 w-10 shrink-0 overflow-hidden rounded-lg border border-rule-2">
                  <span className="flex-1" style={{ background: t.side }} />
                  <span className="flex-1" style={{ background: t.accent }} />
                </span>
                {t.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-base font-medium">Your own colours</legend>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <label className="flex items-center gap-3 text-base">
            <input type="color" value={theme.accent} onChange={(e) => set({ preset: "custom", accent: e.target.value })} className={swatch} aria-label="Main colour" />
            Main colour
          </label>
          <label className="flex items-center gap-3 text-base">
            <input type="color" value={theme.side} onChange={(e) => set({ preset: "custom", side: e.target.value })} className={swatch} aria-label="Menu colour" />
            Menu colour
          </label>
        </div>
        <p className="text-sm text-muted">A very light colour is made darker, so the words on it stay readable.</p>
      </fieldset>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <fieldset className="space-y-2">
          <legend className="text-base font-medium">Menu</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["light", "Light"],
                ["colour", "Filled with colour"],
              ] as const
            ).map(([key, label]) => (
              <Tile key={key} on={theme.menu === key} label={label} onClick={() => set({ menu: key })}>
                {/* a small picture of the page: the menu on the left, a few lines on the right */}
                <span className="flex h-full w-full overflow-hidden rounded-lg border border-rule-2 bg-paper-2">
                  <span className="flex w-1/3 flex-col gap-1 p-1.5" style={{ background: key === "colour" ? theme.side : "var(--color-paper-3)" }}>
                    <span className="h-1.5 rounded-full" style={{ background: key === "colour" ? theme.accent : "var(--color-rule-2)" }} />
                    <span className="h-1 rounded-full opacity-60" style={{ background: key === "colour" ? "#fff" : "var(--color-rule-2)" }} />
                    <span className="h-1 rounded-full opacity-60" style={{ background: key === "colour" ? "#fff" : "var(--color-rule-2)" }} />
                  </span>
                  <span className="flex flex-1 flex-col gap-1.5 p-2">
                    <span className="h-1.5 w-2/3 rounded-full bg-rule-2" />
                    <span className="h-3 rounded bg-paper-3" />
                  </span>
                </span>
              </Tile>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-base font-medium">Brightness</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                [false, "Light"],
                [true, "Dark"],
              ] as const
            ).map(([dark, label]) => (
              <Tile key={label} on={theme.dark === dark} label={label} onClick={() => set({ dark })}>
                {/* the same small page, drawn light or dark; these colours are fixed so each side always looks like itself */}
                <span className="flex h-full w-full flex-col justify-between overflow-hidden rounded-lg border p-2" style={{ background: dark ? "#14161F" : "#F7F8FC", borderColor: dark ? "#2B2E3B" : "#D9DCE8" }}>
                  <span className="h-1.5 w-2/3 rounded-full" style={{ background: dark ? "#C9CCDA" : "#3A3D52" }} />
                  <span className="flex items-center gap-1.5">
                    <span className="h-3 w-8 rounded" style={{ background: theme.accent }} />
                    <span className="h-1 flex-1 rounded-full" style={{ background: dark ? "#3A3E50" : "#CBD0E2" }} />
                  </span>
                </span>
              </Tile>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => applyTheme({ ...DEFAULT_THEME, size: theme.size })} className={btnSecondary}>
          Back to the usual look
        </button>
        <span className="text-sm text-muted">Kept on this computer only. Printouts and the masters&apos; screens do not change.</span>
      </div>
    </div>
  );
}

/** Settings > Size: how big the office pages are drawn (words, buttons, boxes). Six steps; a press shows at once. */
export function SizeSettings() {
  const theme = parseTheme(useLocal(THEME_KEY));
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Size" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {SIZES.map((z) => {
          const on = theme.size === z.key;
          return (
            <button key={z.key} type="button" aria-pressed={on} onClick={() => applyTheme({ ...theme, size: z.key })} className={`flex min-h-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border px-2 py-2 ${on ? "border-accent bg-accent-soft text-accent-deep" : "border-rule bg-paper-2 hover:bg-paper-3"}`}>
              {/* the sample letters keep their own size whatever is chosen, so the six can be compared */}
              <span aria-hidden className="font-medium leading-tight" style={{ fontSize: `${(17 * z.percent) / 100}px` }}>
                Aa
              </span>
              <span className="text-sm font-medium">{z.label}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-2 rounded-2xl border border-rule bg-paper-3/50 p-4">
        <p className="text-sm text-muted">How it looks now</p>
        <div className="flex flex-wrap items-center gap-2">
          <input readOnly tabIndex={-1} aria-label="Sample box" value="Customer name" className={`${input} max-w-xs`} />
          <span aria-hidden className={`${btnPrimary} pointer-events-none`}>Save</span>
          <span aria-hidden className={`${btnSecondary} pointer-events-none`}>Cancel</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => applyTheme({ ...theme, size: DEFAULT_THEME.size })} className={btnSecondary}>
          Back to the usual size
        </button>
        <span className="text-sm text-muted">Kept on this computer only. Printouts and the masters&apos; screens do not change.</span>
      </div>
    </div>
  );
}
