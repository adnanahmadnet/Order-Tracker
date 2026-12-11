import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let w: typeof import("./tick-wait");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  w = await import("./tick-wait");
});

describe("seconds between ticks on the master's check screen", () => {
  it("is 2 until the office saves its own, and keeps what was saved", () => {
    expect(w.tickWaitSeconds()).toBe(2);
    expect(w.saveTickWait("5")).toBe(5);
    expect(w.tickWaitSeconds()).toBe(5);
    expect(w.saveTickWait("0")).toBe(0); // 0 = never ask, and it must not fall back to 2
    expect(w.tickWaitSeconds()).toBe(0);
  });

  it("keeps the number inside the range and falls back to 2 for nonsense", () => {
    expect(w.cleanTickWait("999")).toBe(60);
    expect(w.cleanTickWait("-3")).toBe(0);
    expect(w.cleanTickWait("abc")).toBe(2);
    expect(w.cleanTickWait("")).toBe(2);
  });
});
