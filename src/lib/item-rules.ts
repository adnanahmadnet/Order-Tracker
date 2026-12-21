import { getSetting, setSetting } from "./settings";

const KEY = "item_rules";

/** What happens to customers in progress when an item form is changed. */
export const UPDATE_MODES = [
  { key: "ask", label: "Ask me every time" },
  { key: "always", label: "Always change them too" },
  { key: "never", label: "Never change them" },
] as const;
export type UpdateMode = (typeof UPDATE_MODES)[number]["key"];

/** The office's choices on Settings > Items and checks. */
export type ItemRules = {
  /** an item form was changed: ask, always update customers in progress, or never */
  update: UpdateMode;
  /** offer the usual boutique products when an item is added */
  suggest: boolean;
  /** compare the lengths (kurta against sherwani...) before a customer is sent */
  lengthCheck: boolean;
  /** how much shorter (or longer) it must at least be; 0 = only the same or the wrong way round warns */
  gap: number;
};

export const DEFAULT_ITEM_RULES: ItemRules = { update: "ask", suggest: true, lengthCheck: true, gap: 0 };
export const GAP_MAX = 10;

function clean(v: Partial<Record<keyof ItemRules, unknown>> | null | undefined): ItemRules {
  const gap = Math.round(Number(v?.gap) * 2) / 2; // half inches
  return {
    update: UPDATE_MODES.some((m) => m.key === v?.update) ? (v!.update as UpdateMode) : DEFAULT_ITEM_RULES.update,
    suggest: v?.suggest !== false,
    lengthCheck: v?.lengthCheck !== false,
    gap: Number.isFinite(gap) ? Math.min(GAP_MAX, Math.max(0, gap)) : 0,
  };
}

export function itemRules(): ItemRules {
  try {
    return clean(JSON.parse(getSetting(KEY) || "{}"));
  } catch {
    return DEFAULT_ITEM_RULES;
  }
}

export function saveItemRules(raw: Partial<Record<keyof ItemRules, unknown>>): ItemRules {
  const rules = clean(raw);
  setSetting(KEY, JSON.stringify(rules) === JSON.stringify(DEFAULT_ITEM_RULES) ? "" : JSON.stringify(rules));
  return rules;
}

/**
 * What to do with customers in progress for this save: the office's standing choice, or in "ask" mode the
 * answer that came with the form ("keep"); with no answer they are changed, as before this setting existed.
 */
export function existingChoice(f: FormData): "update" | "keep" {
  const mode = itemRules().update;
  if (mode === "always") return "update";
  if (mode === "never") return "keep";
  return f.get("existing") === "keep" ? "keep" : "update";
}
