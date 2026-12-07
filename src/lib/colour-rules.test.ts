import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { colourBand, DEFAULT_RULES, heatOf, heatParts, heatProps, SHADES } from "./colour";

process.env.DATABASE_URL = ":memory:";

let r: typeof import("./colour-rules");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  r = await import("./colour-rules");
});

const now = new Date(2026, 11, 7); // a Monday
const due = (days: number) => {
  const d = new Date(2026, 11, 7 + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

describe("pink to red before the Karigar due date", () => {
  it("starts light pink a week before, gets darker every day and is red on the date and after", () => {
    expect(heatOf(due(8), now)).toBeNull();
    expect(heatOf(due(7), now)).toMatchObject({ level: 0, flash: true });
    const levels = [7, 6, 5, 4, 3, 2, 1, 0].map((d) => heatOf(due(d), now)!.level);
    expect([...levels].sort((a, b) => a - b)).toEqual(levels);
    expect(new Set(levels).size).toBe(8);
    expect(heatOf(due(0), now)!.level).toBe(1);
    expect(heatOf(due(-5), now)).toMatchObject({ level: 1, flash: true });
  });

  it("paints only the due date box before the date, and the whole card, not flashing, on the date and after", () => {
    expect(heatParts(heatOf(due(3), now))).toMatchObject({ card: { className: "" }, box: { className: "heat heat-flash" } });
    expect(heatParts(heatOf(due(0), now))).toMatchObject({ card: { className: "heat" }, box: { className: "" } });
    expect(heatParts(heatOf(due(-2), now))).toMatchObject({ card: { className: "heat" }, box: { className: "" } });
    expect(heatParts(heatOf(due(30), now))).toMatchObject({ card: { className: "" }, box: { className: "" } });
  });

  it("follows the office's own day counts", () => {
    const rules = { ...DEFAULT_RULES, pinkDays: 10, flashDays: 2 };
    expect(heatOf(due(10), now, rules)).toMatchObject({ level: 0, flash: false });
    expect(heatOf(due(5), now, rules)).toMatchObject({ level: 0.5, flash: false });
    expect(heatOf(due(2), now, rules)!.flash).toBe(true);
    expect(heatOf(due(3), now, { ...rules, flashDays: 0 })!.flash).toBe(false);
    expect(heatOf(due(-1), now, { ...rules, flashDays: 0 })).toMatchObject({ level: 1, flash: false });
    // flashing set earlier than the pink: the card flashes in the lightest pink until the pink starts
    expect(heatOf(due(9), now, { ...DEFAULT_RULES, pinkDays: 3, flashDays: 10 })).toMatchObject({ level: 0, flash: true });
  });

  it("uses the office's Urgent and Coming due days for the tag", () => {
    const rules = { ...DEFAULT_RULES, urgentDays: 5, soonDays: 20 };
    expect(colourBand(due(5), now, rules)).toBe("red");
    expect(colourBand(due(6), now, rules)).toBe("green");
    expect(colourBand(due(20), now, rules)).toBe("green");
    expect(colourBand(due(21), now, rules)).toBe("blue");
  });
});

describe("the saved day counts", () => {
  it("are the defaults until the office saves its own", () => {
    expect(r.colourRules()).toEqual(DEFAULT_RULES);
  });

  it("are kept, and bad numbers fall back to the default", () => {
    expect(r.saveColourRules({ urgentDays: "5", soonDays: "21", pinkDays: "10", flashDays: "0" })).toEqual({ ...DEFAULT_RULES, urgentDays: 5, soonDays: 21, pinkDays: 10, flashDays: 0, flashSeconds: 3 });
    expect(r.colourRules()).toEqual({ ...DEFAULT_RULES, urgentDays: 5, soonDays: 21, pinkDays: 10, flashDays: 0, flashSeconds: 3 });
    expect(r.saveColourRules({ urgentDays: "-1", soonDays: "abc", pinkDays: "2.5", flashDays: "500" })).toEqual(DEFAULT_RULES);
  });

  it("keeps the flashing speed between half a second and 10 seconds, in half seconds", () => {
    expect(r.saveColourRules({ flashSeconds: "6" }).flashSeconds).toBe(6);
    expect(r.colourRules().flashSeconds).toBe(6);
    expect(r.saveColourRules({ flashSeconds: "0.5" }).flashSeconds).toBe(0.5);
    expect(r.saveColourRules({ flashSeconds: "2.5" }).flashSeconds).toBe(2.5);
    expect(r.saveColourRules({ flashSeconds: "2.3" }).flashSeconds).toBe(3);
    expect(r.saveColourRules({ flashSeconds: "0" }).flashSeconds).toBe(3);
    expect(r.saveColourRules({ flashSeconds: "60" }).flashSeconds).toBe(3);
    expect(heatOf(due(2), now, { ...DEFAULT_RULES, flashSeconds: 6 })!.seconds).toBe(6);
  });

  it("never lets Coming due end before Urgent", () => {
    expect(r.saveColourRules({ urgentDays: "10", soonDays: "4" }).soonDays).toBe(10);
  });

  it("keeps flashing on for settings saved before the switch, and takes the switch from the form", () => {
    const old = { urgentDays: 3, soonDays: 14, pinkDays: 7, flashDays: 7, flashSeconds: 3 };
    expect(r.cleanRules(JSON.parse(JSON.stringify(old)))).toMatchObject({ flashOn: true, shades: "pink" });
    expect(r.cleanRules({ flashOn: "0" }).flashOn).toBe(false);
    expect(r.cleanRules({ flashOn: "1" }).flashOn).toBe(true);
    expect(r.cleanRules({ flashOn: false }).flashOn).toBe(false);
    expect(r.cleanRules({ flashOn: true }).flashOn).toBe(true);
    expect(r.cleanRules({ flashOn: "maybe" }).flashOn).toBe(true);
    expect(r.saveColourRules({ flashOn: "0", flashDays: "5", flashSeconds: "6" })).toMatchObject({ flashOn: false, flashDays: 5, flashSeconds: 6 });
    expect(r.colourRules().flashOn).toBe(false);
  });

  it("keeps a known shade set and falls back to pink for an unknown one", () => {
    expect(r.cleanRules({ shades: "rose" }).shades).toBe("rose");
    expect(r.cleanRules({ shades: "purple" }).shades).toBe("pink");
    expect(r.saveColourRules({ shades: "berry" }).shades).toBe("berry");
    expect(heatOf(due(3), now, r.colourRules())!.shades).toBe("berry");
  });
});

describe("flashing switch and shades", () => {
  it("flash by default, in pink", () => {
    expect(DEFAULT_RULES).toMatchObject({ flashOn: true, shades: "pink" });
    expect(heatOf(due(3), now)).toMatchObject({ flash: true, shades: "pink" });
  });

  it("never flash when the switch is off, and keep the same colour", () => {
    const off = { ...DEFAULT_RULES, flashOn: false };
    for (const d of [10, 7, 5, 3, 1, 0, -1, -5]) {
      const on = heatOf(due(d), now);
      const h = heatOf(due(d), now, off);
      expect(h?.flash ?? false).toBe(false);
      expect(h?.level).toBe(on?.level);
    }
    expect(heatParts(heatOf(due(3), now, off))).toMatchObject({ box: { className: "heat" } });
  });

  it("paint a rose heat with the rose colours, and pink without any", () => {
    const rose = SHADES.find((s) => s.key === "rose")!;
    const style = heatProps(heatOf(due(3), now, { ...DEFAULT_RULES, shades: "rose" }))!.style as Record<string, unknown>;
    expect(style["--heat-to"]).toBe(rose.to);
    expect(style["--heat-edge-to"]).toBe(rose.edgeTo);
    expect(heatParts(heatOf(due(-1), now, { ...DEFAULT_RULES, shades: "rose" })).card.style).toMatchObject({ "--heat-from": rose.from });
    expect(heatProps(heatOf(due(3), now))!.style).not.toHaveProperty("--heat-to");
  });
});

describe("what is coloured", () => {
  const ruled = (paint: "both" | "date" | "card") => ({ ...DEFAULT_RULES, paint });

  it("is the date first, then the whole card, by default and for settings saved before the choice", () => {
    expect(DEFAULT_RULES.paint).toBe("both");
    const old = { urgentDays: 3, soonDays: 14, pinkDays: 7, flashDays: 7, flashSeconds: 3, flashOn: true, shades: "rose" };
    expect(r.cleanRules(JSON.parse(JSON.stringify(old))).paint).toBe("both");
    expect(heatOf(due(3), now, r.cleanRules(old))!.paint).toBe("both");
  });

  it("keeps a known choice and falls back for an unknown one", () => {
    expect(r.cleanRules({ paint: "card" }).paint).toBe("card");
    expect(r.cleanRules({ paint: "date" }).paint).toBe("date");
    expect(r.cleanRules({ paint: "sky" }).paint).toBe("both");
    expect(r.saveColourRules({ paint: "card" }).paint).toBe("card");
    expect(r.colourRules().paint).toBe("card");
  });

  it("both: the box before the date, the whole card without flashing from it", () => {
    expect(heatParts(heatOf(due(3), now, ruled("both")))).toMatchObject({ card: { className: "" }, box: { className: "heat heat-flash" } });
    expect(heatParts(heatOf(due(0), now, ruled("both")))).toMatchObject({ card: { className: "heat" }, box: { className: "" } });
  });

  it("date: only the box, also on the date and after it, never flashing then", () => {
    expect(heatParts(heatOf(due(3), now, ruled("date")))).toMatchObject({ card: { className: "" }, box: { className: "heat heat-flash" } });
    expect(heatParts(heatOf(due(0), now, ruled("date")))).toMatchObject({ card: { className: "" }, box: { className: "heat" } });
    expect(heatParts(heatOf(due(-4), now, ruled("date")))).toMatchObject({ card: { className: "" }, box: { className: "heat" } });
  });

  it("card: the whole card from the first day, flashing before the date, the box never", () => {
    expect(heatParts(heatOf(due(3), now, ruled("card")))).toMatchObject({ card: { className: "heat heat-flash" }, box: { className: "" } });
    expect(heatParts(heatOf(due(0), now, ruled("card")))).toMatchObject({ card: { className: "heat" }, box: { className: "" } });
    expect(heatParts(heatOf(due(-4), now, ruled("card")))).toMatchObject({ card: { className: "heat" }, box: { className: "" } });
    expect(heatParts(heatOf(due(30), now, ruled("card")))).toMatchObject({ card: { className: "" }, box: { className: "" } });
  });
});
