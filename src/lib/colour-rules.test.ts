import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { colourBand, DEFAULT_RULES, heatOf, heatParts } from "./colour";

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
    expect(r.saveColourRules({ urgentDays: "5", soonDays: "21", pinkDays: "10", flashDays: "0" })).toEqual({ urgentDays: 5, soonDays: 21, pinkDays: 10, flashDays: 0, flashSeconds: 3 });
    expect(r.colourRules()).toEqual({ urgentDays: 5, soonDays: 21, pinkDays: 10, flashDays: 0, flashSeconds: 3 });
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
});
