import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let ps: typeof import("./picture-sizes");
let set: typeof import("./picture-size-settings");
let p: typeof import("./print");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  ps = await import("./picture-sizes");
  set = await import("./picture-size-settings");
  p = await import("./print");
});

describe("printed picture sizes", () => {
  it("starts with the usual sizes and keeps what the office saves", () => {
    expect(set.pictureSizes()).toEqual(ps.DEFAULT_SIZES);
    set.savePictureSizes({ ref: "150", field: "60", box: "30", other: "100" });
    expect(set.pictureSizes()).toEqual({ ref: 150, field: 60, box: 30, other: 100 });
    set.savePictureSizes(ps.DEFAULT_SIZES);
  });

  it("falls back to the usual size for a value that is out of range or not a whole number", () => {
    expect(ps.cleanSizes({ ref: "5000", field: "abc", box: "12.5", other: "" })).toEqual(ps.DEFAULT_SIZES);
    expect(ps.cleanSizes({ ref: 200, box: 10 })).toEqual({ ...ps.DEFAULT_SIZES, ref: 200, box: 10 });
    expect(ps.cleanSizes(null)).toEqual(ps.DEFAULT_SIZES);
  });

  it("prints many pictures smaller, in step with the chosen size", () => {
    expect([1, 3, 6, 12].map((n) => ps.otherHeightMm(n))).toEqual([70, 56, 42, 32]);
    expect(ps.otherHeightMm(1, 140)).toBe(140);
    expect(ps.otherHeightMm(3, 140)).toBe(112);
    const sheet = (n: number) => ({ key: "k", title: "T", items: [{ label: "x", colour: "", details: [], measures: [], photoIds: Array(n).fill(1) }] });
    expect(p.photoHeightMm(sheet(1), 140)).toBe(140);
  });

  it("gives a bigger printed picture more pixels, so it is never less sharp on paper", () => {
    const dpi = (mm: number) => ps.printPx(mm) / 1.5 / (mm / 25.4);
    for (const mm of [20, 42, 90, 120, 135]) expect(dpi(mm)).toBeGreaterThanOrEqual(299);
    expect(ps.printPx(150)).toBeGreaterThan(ps.printPx(90));
    expect(ps.printPx(200)).toBe(2400); // all that is stored
  });
});
