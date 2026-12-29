// The office's own look: a ready-made theme or the office's own two colours, light or dark. Kept in the browser
// (each computer its own), never in the database. No imports: the Settings panel and the sidebar both use it.

export type OfficeTheme = {
  /** a key of THEMES, or "custom" for the office's own colours */
  preset: string;
  /** the main colour: buttons, links, the lit row */
  accent: string;
  /** the dark colour of the menu (and of the phone's top bar) */
  side: string;
  /** the menu: light like the page, or filled with the dark colour */
  menu: "light" | "colour";
  dark: boolean;
  /** how big the words (and everything sized with them) are on the office pages; a key of SIZES */
  size: string;
};

/** Text size choices: a share of the browser's own size, so the browser's zoom and its text setting still work. */
export const SIZES: { key: string; label: string; percent: number }[] = [
  { key: "xsmall", label: "Very small", percent: 85 },
  { key: "small", label: "Small", percent: 92.5 },
  { key: "usual", label: "Usual", percent: 100 },
  { key: "medium", label: "Medium", percent: 107.5 },
  { key: "large", label: "Large", percent: 115 },
  { key: "xlarge", label: "Very large", percent: 125 },
];

export const THEMES: { key: string; label: string; accent: string; side: string }[] = [
  { key: "violet", label: "Violet", accent: "#4F46E5", side: "#1B1A4B" },
  { key: "navy", label: "Navy", accent: "#1D4ED8", side: "#0F1E3D" },
  { key: "green", label: "Green", accent: "#15803D", side: "#0F2A1D" },
  { key: "maroon", label: "Maroon", accent: "#9F1239", side: "#3B0A18" },
  { key: "teal", label: "Teal", accent: "#0F766E", side: "#0B2B2A" },
  { key: "charcoal", label: "Charcoal", accent: "#374151", side: "#111827" },
];

export const DEFAULT_THEME: OfficeTheme = { preset: "violet", accent: "#4F46E5", side: "#1B1A4B", menu: "light", dark: false, size: "usual" };

/** Where the browser keeps the choice, and the ready CSS made from it (read by a tiny script before the page is drawn). */
export const THEME_KEY = "office-theme";
export const THEME_CSS_KEY = "office-theme-css";
export const THEME_EVENT = "office-theme";

const HEX = /^#[0-9a-f]{6}$/i;

export function cleanTheme(v: unknown): OfficeTheme {
  const t = (v && typeof v === "object" ? v : {}) as Partial<OfficeTheme>;
  const preset = THEMES.find((p) => p.key === t.preset);
  return {
    preset: preset ? preset.key : t.preset === "custom" ? "custom" : DEFAULT_THEME.preset,
    accent: preset ? preset.accent : HEX.test(String(t.accent)) ? String(t.accent).toUpperCase() : DEFAULT_THEME.accent,
    side: preset ? preset.side : HEX.test(String(t.side)) ? String(t.side).toUpperCase() : DEFAULT_THEME.side,
    menu: t.menu === "colour" ? "colour" : "light",
    dark: t.dark === true,
    size: SIZES.some((z) => z.key === t.size) ? String(t.size) : DEFAULT_THEME.size,
  };
}

export function parseTheme(raw: string | null | undefined): OfficeTheme {
  try {
    return cleanTheme(JSON.parse(raw || "{}"));
  } catch {
    return DEFAULT_THEME;
  }
}

type Hsl = [number, number, number];

function toHsl(hex: string): Hsl {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s * 100, l * 100];
}

const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h)} ${Math.round(Math.max(0, Math.min(100, s)))}% ${Math.round(Math.max(0, Math.min(100, l)) * 10) / 10}%)`;

/** How bright a colour looks (0 black to 1 white), for telling whether white words can be read on it. */
function luminance(h: number, s: number, l: number): number {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const ch = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(0) + 0.7152 * ch(8) + 0.0722 * ch(4);
}

/** The lightness (at most `max`) at which white words on the colour are easy to read (contrast 4.5 to 1). */
function readableL(h: number, s: number, max: number): number {
  let l = max;
  while (l > 20 && 1.05 / (luminance(h, s, l) + 0.05) < 4.5) l -= 1;
  return l;
}

/**
 * The colour variables of a theme, as CSS for the office pages. Whatever colours are chosen, the text stays readable:
 * the main colour is kept dark enough for white words on it, the menu colour dark enough for its light words, and the
 * page colours are worked out from the main colour's hue. The usual look (Violet, light) needs no CSS at all.
 */
export function themeVars(theme: OfficeTheme): Record<string, string> {
  const t = cleanTheme(theme);
  const out: Record<string, string> = {};
  const usual = t.preset === DEFAULT_THEME.preset && !t.dark;
  const [h, s0, l0] = toHsl(t.accent);
  const s = Math.min(s0, 85);
  const tint = Math.min(s0, 40); // how much of the hue the page itself carries (a grey theme stays grey)
  const [sh, ss0, sl0] = toHsl(t.side);
  const ss = Math.min(ss0, 70);
  const sl = Math.min(sl0, 24);

  if (!usual) {
    const accentL = readableL(h, s, t.dark ? Math.min(Math.max(l0, 46), 56) : Math.min(l0, 50));
    const accent = hsl(h, s, accentL);
    const side = hsl(sh, ss, t.dark ? Math.min(sl, 11) : sl);
    const side2 = hsl(sh, ss, (t.dark ? Math.min(sl, 11) : sl) + 13);
    Object.assign(out, {
      "--color-accent": accent,
      "--color-focus": accent,
      "--color-accent-ink": "#FFFFFF",
      "--color-side": side,
      "--color-side-2": side2,
      "--color-side-text": hsl(sh, Math.min(ss, 45), 86),
      "--color-primary": accent,
      "--color-primary-content": "#FFFFFF",
      "--color-accent-content": "#FFFFFF",
      "--color-info": accent,
    });
    if (!t.dark) {
      const deep = hsl(h, s, Math.max(accentL - 14, 16));
      const soft = hsl(h, Math.min(s0, 90), 93);
      Object.assign(out, {
        "--color-accent-deep": deep,
        "--color-accent-soft": soft,
        "--color-accent-wash": soft,
        "--color-secondary": deep,
        "--color-paper": hsl(h, tint, 96.5),
        "--color-paper-3": hsl(h, tint, 93),
        "--color-rule": hsl(h, tint * 0.8, 89),
        "--color-rule-2": hsl(h, tint * 0.8, 79),
        "--color-key-edge": hsl(h, tint * 0.8, 79),
        "--color-ink": hsl(h, tint, 12),
        "--color-ink-2": hsl(h, tint * 0.7, 28),
        "--color-muted": hsl(h, tint * 0.5, 44),
        "--color-base-200": hsl(h, tint, 96.5),
        "--color-base-300": hsl(h, tint * 0.8, 89),
        "--color-base-content": hsl(h, tint, 12),
        "--color-neutral": hsl(h, tint, 12),
      });
    }
  }

  if (t.dark) {
    const d = Math.min(tint, 20);
    const paper2 = hsl(h, d, 13);
    const ink = hsl(h, d, 94);
    const softAccent = hsl(h, Math.min(s0, 45), 24);
    Object.assign(out, {
      "color-scheme": "dark",
      "--color-paper": hsl(h, d, 8.5),
      "--color-paper-2": paper2,
      "--color-paper-3": hsl(h, d, 19),
      "--color-ink": ink,
      "--color-ink-2": hsl(h, d, 84),
      "--color-muted": hsl(h, d * 0.7, 66),
      "--color-rule": hsl(h, d, 24),
      "--color-rule-2": hsl(h, d, 36),
      "--color-key-face": paper2,
      "--color-key-edge": hsl(h, d, 36),
      "--color-accent-deep": hsl(h, Math.min(s0, 85), 80),
      "--color-accent-soft": softAccent,
      "--color-accent-wash": softAccent,
      "--color-secondary": hsl(h, s, 40),
      "--color-secondary-content": "#FFFFFF",
      "--color-base-100": paper2,
      "--color-base-200": hsl(h, d, 8.5),
      "--color-base-300": hsl(h, d, 24),
      "--color-base-content": ink,
      "--color-neutral": hsl(h, d, 19),
      "--color-neutral-content": ink,
      "--color-bad": "oklch(68% 0.17 27)",
      "--color-thread": "oklch(68% 0.17 27)",
      "--color-error": "oklch(62% 0.19 27)",
      "--color-bad-soft": "oklch(29% 0.07 27)",
      "--color-ok": "oklch(72% 0.14 150)",
      "--color-leaf": "oklch(72% 0.14 150)",
      "--color-success": "oklch(56% 0.13 150)",
      "--color-ok-soft": "oklch(28% 0.05 150)",
      "--color-cool": "oklch(73% 0.13 255)",
      "--color-cloth": "oklch(73% 0.13 255)",
      "--color-cool-soft": "oklch(29% 0.06 255)",
    });
  }

  if (t.menu === "colour") {
    Object.assign(out, {
      "--sb-bg": "var(--color-side)",
      "--sb-text": "var(--color-side-text)",
      "--sb-strong": "#FFFFFF",
      "--sb-muted": "color-mix(in oklab, var(--color-side-text) 70%, transparent)",
      "--sb-hover": "var(--color-side-2)",
      "--sb-active-bg": "var(--color-accent)",
      "--sb-active-text": "#FFFFFF",
      "--sb-rule": "var(--color-side-2)",
      "--sb-field": "var(--color-side-2)",
    });
  }
  return out;
}

/** The CSS text for the office pages (screen only, so a printout never takes the theme). Empty for the usual look. */
export function themeCss(theme: OfficeTheme): string {
  const vars = Object.entries(themeVars(theme));
  const percent = SIZES.find((z) => z.key === cleanTheme(theme).size)?.percent ?? 100;
  // only while an office page is open: the style stays in the page when the office moves on to the Live board
  const size = percent === 100 ? "" : `html:has(#office-root){font-size:${percent}%}`;
  const colours = vars.length === 0 ? "" : `#office-root{${vars.map(([k, v]) => `${k}:${v}`).join(";")}}`;
  return colours || size ? `@media screen{${colours}${size}}` : "";
}

/** Put a theme on the page now and remember it in this browser. Browser only. */
export function applyTheme(theme: OfficeTheme, remember = true) {
  const t = cleanTheme(theme);
  const css = themeCss(t);
  if (remember) {
    try {
      if (JSON.stringify(t) === JSON.stringify(DEFAULT_THEME)) {
        localStorage.removeItem(THEME_KEY);
        localStorage.removeItem(THEME_CSS_KEY);
      } else {
        localStorage.setItem(THEME_KEY, JSON.stringify(t));
        localStorage.setItem(THEME_CSS_KEY, JSON.stringify({ css, dark: t.dark }));
      }
    } catch {
      // private mode: the theme still shows until the page is reloaded
    }
  }
  let style = document.getElementById("office-theme-style");
  if (!style) {
    style = document.createElement("style");
    style.id = "office-theme-style";
    document.head.appendChild(style);
  }
  style.textContent = css;
  document.getElementById("office-root")?.classList.toggle("office-dark", t.dark);
  if (remember) {
    window.dispatchEvent(new Event(THEME_EVENT));
    window.dispatchEvent(new Event("local-value")); // the readers of use-local.ts (the Settings panel) see the new choice
  }
}

/**
 * Runs before the page is drawn (an inline script at the top of the office pages), so a chosen theme never flashes in
 * late. Written as text on purpose: it cannot import anything.
 */
export const THEME_BOOT = `(function(){try{var v=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_CSS_KEY)})||"null");if(!v)return;var s=document.getElementById("office-theme-style");if(!s){s=document.createElement("style");s.id="office-theme-style";document.head.appendChild(s)}s.textContent=v.css||"";var r=document.getElementById("office-root");if(r&&v.dark)r.classList.add("office-dark")}catch(e){}})()`;
