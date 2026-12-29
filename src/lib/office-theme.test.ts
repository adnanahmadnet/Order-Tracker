import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, THEMES, cleanTheme, parseTheme, themeCss, themeVars } from "./office-theme";

/** contrast of white words on an "hsl(h s% l%)" colour */
function whiteOn(colour: string): number {
  const [h, s, l] = colour.match(/[\d.]+/g)!.map(Number);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const ch = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 1.05 / (0.2126 * ch(0) + 0.7152 * ch(8) + 0.0722 * ch(4) + 0.05);
}

describe("the office theme", () => {
  it("the usual look needs no CSS, so nothing changes until the office picks a theme", () => {
    expect(themeVars(DEFAULT_THEME)).toEqual({});
    expect(themeCss(DEFAULT_THEME)).toBe("");
    expect(parseTheme(null)).toEqual(DEFAULT_THEME);
    expect(parseTheme("not json")).toEqual(DEFAULT_THEME);
  });

  it("a ready-made theme carries its own colours; anything broken falls back to the usual one", () => {
    expect(cleanTheme({ preset: "green", accent: "#000000", dark: true })).toMatchObject({ preset: "green", accent: "#15803D", side: "#0F2A1D", dark: true });
    expect(cleanTheme({ preset: "custom", accent: "red", side: "#abcdef" })).toMatchObject({ preset: "custom", accent: DEFAULT_THEME.accent, side: "#ABCDEF" });
    expect(cleanTheme({ preset: "no-such" }).preset).toBe("violet");
  });

  it("white words stay readable on the main colour, whatever colour is chosen, light or dark", () => {
    const picks = [...THEMES.map((t) => t.accent), "#FFE066", "#FFFFFF", "#00FFFF", "#FF99CC", "#7CFC00"];
    for (const accent of picks) {
      for (const dark of [false, true]) {
        const main = themeVars({ ...DEFAULT_THEME, preset: "custom", accent, side: "#111827", dark })["--color-accent"];
        expect(whiteOn(main), `${accent} ${dark ? "dark" : "light"} -> ${main}`).toBeGreaterThanOrEqual(4.4);
      }
    }
  });

  it("dark mode turns the page dark and the words light; the CSS is for the screen only", () => {
    const vars = themeVars({ ...DEFAULT_THEME, dark: true });
    expect(vars["color-scheme"]).toBe("dark");
    expect(Number(vars["--color-paper"].match(/([\d.]+)%\)$/)![1])).toBeLessThan(15);
    expect(Number(vars["--color-ink"].match(/([\d.]+)%\)$/)![1])).toBeGreaterThan(85);
    expect(themeCss({ ...DEFAULT_THEME, dark: true }).startsWith("@media screen{#office-root{")).toBe(true);
  });

  it("text size: only the office pages, nothing for Normal, an unknown size is Normal", () => {
    expect(themeCss({ ...DEFAULT_THEME, size: "large" })).toBe("@media screen{html:has(#office-root){font-size:115%}}");
    expect(themeCss({ ...DEFAULT_THEME, size: "small" })).toContain("font-size:92.5%");
    expect(themeCss({ ...DEFAULT_THEME, dark: true, size: "xlarge" })).toMatch(/^@media screen\{#office-root\{.*\}html:has\(#office-root\)\{font-size:125%\}\}$/);
    expect(cleanTheme({ size: "huge" }).size).toBe("usual");
    expect(cleanTheme({ preset: "navy" }).size).toBe("usual");
  });

  it("the menu is light unless the office fills it with the menu colour", () => {
    expect(themeVars({ ...DEFAULT_THEME, preset: "navy", accent: "#1D4ED8", side: "#0F1E3D" })["--sb-bg"]).toBeUndefined();
    expect(themeVars({ ...DEFAULT_THEME, menu: "colour" })["--sb-bg"]).toBe("var(--color-side)");
  });
});
