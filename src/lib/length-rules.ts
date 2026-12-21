import { getSetting, setSetting } from "./settings";
import { itemRules } from "./item-rules";
import { cleanRules, defaultRules, type LengthConfig } from "./measure-check";

const KEY = "length_rules";

/**
 * The office's measurement rules (Settings > Measurement rules). Nothing saved yet = the usual rules from the
 * product list, with the old "shorter by at least" number as their gap.
 */
export function lengthConfig(): LengthConfig & { custom: boolean } {
  try {
    const v = JSON.parse(getSetting(KEY) || "null") as { rules?: unknown; sameLength?: unknown } | null;
    if (v && Array.isArray(v.rules)) return { rules: cleanRules(v.rules), sameLength: v.sameLength !== false, custom: true };
  } catch {
    // a broken value: fall back to the usual rules
  }
  return { rules: defaultRules(itemRules().gap), sameLength: true, custom: false };
}

export function saveLengthConfig(raw: { rules: unknown; sameLength: boolean }): LengthConfig {
  const cfg = { rules: cleanRules(raw.rules), sameLength: raw.sameLength };
  setSetting(KEY, JSON.stringify(cfg));
  return cfg;
}

/** Back to the usual rules. */
export function resetLengthConfig() {
  setSetting(KEY, "");
}
