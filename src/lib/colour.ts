import type { CSSProperties } from "react";

export type Band = "red" | "green" | "blue";

/** The day counts behind the tags and the pink-to-red colour. The office sets them on the Due colours page. */
export type ColourRules = {
  urgentDays: number; // overdue or due within this many days = Urgent
  soonDays: number; // due within this many days = Coming due
  pinkDays: number; // the card turns light pink this many days before the due date, then darker each day
  flashDays: number; // the card flashes from this many days before the due date (0 = never)
  flashSeconds: number; // how long one flash takes: more seconds = slower
  flashOn: boolean; // false = nothing flashes, whatever flashDays says (the days and speed are kept)
  shades: ShadeKey; // which light-to-dark colours the heat uses
  paint: PaintKey; // what is coloured: the due date box, the whole card, or the box first and the card from the due date
};

/** What gets the heat. "both" is the original look: the date box before the due date, the whole card from it. */
export const PAINTS = [
  { key: "both", name: "Date first, then the whole card", hint: "The date is coloured before the due date. The whole card from the due date." },
  { key: "date", name: "Date only", hint: "Only the date is coloured, also after the due date." },
  { key: "card", name: "Whole card", hint: "The whole card is coloured from the first day." },
] as const;
export type PaintKey = (typeof PAINTS)[number]["key"];

export function isPaintKey(v: unknown): v is PaintKey {
  return PAINTS.some((p) => p.key === v);
}

/** The ready-made light-to-dark colour sets the office can pick for the heat. "pink" is the original look. */
export const SHADES = [
  { key: "pink", name: "Pink to red", from: "oklch(96.5% 0.03 350)", to: "oklch(84% 0.1 27)", edgeFrom: "oklch(80% 0.11 350)", edgeTo: "oklch(48% 0.19 27)" },
  { key: "rose", name: "Rose", from: "oklch(96.5% 0.03 5)", to: "oklch(83% 0.11 8)", edgeFrom: "oklch(80% 0.11 5)", edgeTo: "oklch(50% 0.19 10)" },
  { key: "coral", name: "Coral", from: "oklch(96.5% 0.035 45)", to: "oklch(84% 0.11 38)", edgeFrom: "oklch(82% 0.11 45)", edgeTo: "oklch(55% 0.18 38)" },
  { key: "red", name: "Red", from: "oklch(96% 0.03 25)", to: "oklch(82% 0.12 27)", edgeFrom: "oklch(80% 0.11 25)", edgeTo: "oklch(48% 0.19 27)" },
  { key: "blush", name: "Soft blush", from: "oklch(97% 0.02 15)", to: "oklch(87% 0.07 18)", edgeFrom: "oklch(84% 0.08 15)", edgeTo: "oklch(55% 0.17 22)" },
  { key: "berry", name: "Berry", from: "oklch(96% 0.035 345)", to: "oklch(82% 0.11 350)", edgeFrom: "oklch(80% 0.11 345)", edgeTo: "oklch(48% 0.18 355)" },
] as const;
export type ShadeKey = (typeof SHADES)[number]["key"];

export function isShadeKey(v: unknown): v is ShadeKey {
  return SHADES.some((s) => s.key === v);
}

/**
 * The custom properties that give `.heat` (globals.css) a shade set. Empty for "pink": the CSS falls back to it,
 * so a card without them keeps the original look.
 */
export function shadeVars(key: ShadeKey): CSSProperties {
  const s = SHADES.find((x) => x.key === key);
  if (!s || s.key === "pink") return {};
  return { "--heat-from": s.from, "--heat-to": s.to, "--heat-edge-from": s.edgeFrom, "--heat-edge-to": s.edgeTo } as CSSProperties;
}

export const DEFAULT_RULES: ColourRules = { urgentDays: 3, soonDays: 14, pinkDays: 7, flashDays: 7, flashSeconds: 3, flashOn: true, shades: "pink", paint: "both" };
export const FLASH_SECONDS = { min: 0.5, max: 10, step: 0.5 };
export const MAX_RULE_DAYS = 90;

/** Whole days from today until a YYYY-MM-DD date (negative = overdue). */
export function daysUntil(dateStr: string, now: Date = new Date()): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const due = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86_400_000);
}

/** "120 days left", "Tomorrow", "Today", "3 days ago" for the office's event date. */
export function daysLeftText(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `${days} days left` : `${-days} days ago`;
}

/**
 * Only the deadline (the Karigar due date) decides this, never the place in the list: moving an order up or down
 * does not change its tag.
 * Red (Urgent): overdue or due very soon. Green (Coming due): due in the next weeks. Blue (On Time): everything else.
 */
export function colourBand(karigarDueDate: string, now: Date = new Date(), rules: ColourRules = DEFAULT_RULES): Band {
  const days = daysUntil(karigarDueDate, now);
  if (days <= rules.urgentDays) return "red";
  if (days <= rules.soonDays) return "green";
  return "blue";
}

/** How far a card is from light pink (0) to red (1), whether it flashes, in which shade set and on what. */
export type Heat = { level: number; flash: boolean; seconds: number; shades: ShadeKey; paint: PaintKey };

/**
 * The pink-to-red colour of a card, from the Karigar due date only. Light pink when `pinkDays` are left, a step darker
 * each day, full red on the due date and after it. Null = too far away, the card keeps its usual look.
 */
export function heatOf(karigarDueDate: string, now: Date = new Date(), rules: ColourRules = DEFAULT_RULES): Heat | null {
  if (!karigarDueDate) return null; // a draft from the Front desk has no due date yet
  const days = daysUntil(karigarDueDate, now);
  const flash = rules.flashOn && rules.flashDays > 0 && days <= rules.flashDays;
  if (days > rules.pinkDays && !flash && days > 0) return null;
  const level = days <= 0 ? 1 : days >= rules.pinkDays ? 0 : 1 - days / rules.pinkDays;
  return { level: Math.round(level * 100) / 100, flash, seconds: rules.flashSeconds, shades: rules.shades, paint: rules.paint };
}

/** The class and style that paint a card with its heat (see `.heat` in globals.css). */
export function heatProps(heat: Heat | null | undefined): { className: string; style?: CSSProperties } {
  if (!heat) return { className: "" };
  return {
    className: heat.flash ? "heat heat-flash" : "heat",
    style: { "--heat": heat.level, ...(heat.flash ? { "--heat-speed": `${heat.seconds}s` } : {}), ...shadeVars(heat.shades) } as CSSProperties,
  };
}

/**
 * Where the heat is painted, by `heat.paint`: "both" = the due date box before the date, the whole card on the date
 * and after it; "date" = always the box; "card" = always the whole card. Whatever is coloured may flash before the
 * due date, never on it or after it. Each part is ready to spread onto its element.
 */
export function heatParts(heat: Heat | null | undefined) {
  const none = { className: "" as string, style: undefined as CSSProperties | undefined };
  if (!heat) return { card: none, box: none };
  const due = heat.level >= 1;
  const painted = heatProps(due ? { ...heat, flash: false } : heat);
  const onCard = heat.paint === "card" || (heat.paint !== "date" && due);
  return onCard ? { card: painted, box: none } : { card: none, box: painted };
}

// Left band colour on order cards, and a word so colour is never the only signal.
export const BAND_CLASS: Record<Band, string> = {
  red: "border-l-thread",
  green: "border-l-leaf",
  blue: "border-l-cloth",
};

export const BAND_LABEL: Record<Band, { text: string; className: string }> = {
  red: { text: "Urgent", className: "text-thread" },
  green: { text: "Coming due", className: "text-leaf" },
  blue: { text: "On Time", className: "text-cloth" },
};
