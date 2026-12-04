import type { CSSProperties } from "react";

export type Band = "red" | "green" | "blue";

/** The day counts behind the tags and the pink-to-red colour. The office sets them on the Due colours page. */
export type ColourRules = {
  urgentDays: number; // overdue or due within this many days = Urgent
  soonDays: number; // due within this many days = Coming due
  pinkDays: number; // the card turns light pink this many days before the due date, then darker each day
  flashDays: number; // the card flashes from this many days before the due date (0 = never)
  flashSeconds: number; // how long one flash takes: more seconds = slower
};

export const DEFAULT_RULES: ColourRules = { urgentDays: 3, soonDays: 14, pinkDays: 7, flashDays: 7, flashSeconds: 3 };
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

/** How far a card is from light pink (0) to red (1), and whether it flashes. */
export type Heat = { level: number; flash: boolean; seconds: number };

/**
 * The pink-to-red colour of a card, from the Karigar due date only. Light pink when `pinkDays` are left, a step darker
 * each day, full red on the due date and after it. Null = too far away, the card keeps its usual look.
 */
export function heatOf(karigarDueDate: string, now: Date = new Date(), rules: ColourRules = DEFAULT_RULES): Heat | null {
  const days = daysUntil(karigarDueDate, now);
  const flash = rules.flashDays > 0 && days <= rules.flashDays;
  if (days > rules.pinkDays && !flash && days > 0) return null;
  const level = days <= 0 ? 1 : days >= rules.pinkDays ? 0 : 1 - days / rules.pinkDays;
  return { level: Math.round(level * 100) / 100, flash, seconds: rules.flashSeconds };
}

/** The class and style that paint a card with its heat (see `.heat` in globals.css). */
export function heatProps(heat: Heat | null | undefined): { className: string; style?: CSSProperties } {
  if (!heat) return { className: "" };
  return { className: heat.flash ? "heat heat-flash" : "heat", style: { "--heat": heat.level, ...(heat.flash ? { "--heat-speed": `${heat.seconds}s` } : {}) } as CSSProperties };
}

/**
 * Where the heat is painted: the whole card only on the due date and after it; before that only the due date box.
 * Each part is ready to spread onto its element.
 */
export function heatParts(heat: Heat | null | undefined) {
  const none = { className: "" as string, style: undefined as CSSProperties | undefined };
  if (!heat) return { card: none, box: none };
  // a red card never flashes; only the date box does, before the date
  return heat.level >= 1 ? { card: heatProps({ ...heat, flash: false }), box: none } : { card: none, box: heatProps(heat) };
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
