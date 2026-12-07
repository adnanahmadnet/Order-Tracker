import { DEFAULT_RULES, FLASH_SECONDS, isPaintKey, isShadeKey, MAX_RULE_DAYS, type ColourRules } from "./colour";
import { getSetting, setSetting } from "./settings";

const KEY = "colour_rules";
const FIELDS = ["urgentDays", "soonDays", "pinkDays", "flashDays"] as const;

/** Whole days from 0 to MAX_RULE_DAYS; anything else falls back to the default. "Coming due" never ends before "Urgent". */
export function cleanRules(input: Partial<Record<keyof ColourRules, unknown>>): ColourRules {
  const rules = { ...DEFAULT_RULES };
  for (const f of FIELDS) {
    const raw = input[f];
    const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
    if (Number.isInteger(n) && n >= 0 && n <= MAX_RULE_DAYS) rules[f] = n;
  }
  const secs = Number(typeof input.flashSeconds === "string" && input.flashSeconds.trim() === "" ? NaN : input.flashSeconds);
  if (Number.isInteger(secs / FLASH_SECONDS.step) && secs >= FLASH_SECONDS.min && secs <= FLASH_SECONDS.max) rules.flashSeconds = secs;
  // older saved settings have no flashOn: they keep flashing
  if (input.flashOn === false || input.flashOn === "0" || input.flashOn === "false") rules.flashOn = false;
  if (isShadeKey(input.shades)) rules.shades = input.shades;
  // older saved settings have no paint: they keep the original look ("both")
  if (isPaintKey(input.paint)) rules.paint = input.paint;
  rules.soonDays = Math.max(rules.soonDays, rules.urgentDays);
  return rules;
}

/** The day counts the office chose (the defaults until it saves its own). */
export function colourRules(): ColourRules {
  const saved = getSetting(KEY);
  if (!saved) return { ...DEFAULT_RULES };
  try {
    return cleanRules(JSON.parse(saved));
  } catch {
    return { ...DEFAULT_RULES };
  }
}

export function saveColourRules(input: Partial<Record<keyof ColourRules, unknown>>): ColourRules {
  const rules = cleanRules(input);
  setSetting(KEY, JSON.stringify(rules));
  return rules;
}
