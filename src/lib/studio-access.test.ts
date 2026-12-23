import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createSession, verifySession } from "./admin-session";

process.env.DATABASE_URL = ":memory:";
process.env.ADMIN_PASSWORD = "office-password-1";
process.env.SESSION_SECRET = "a-long-test-secret-0123456789";

let s: typeof import("./studio-access");
let a: typeof import("./admin-password");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  s = await import("./studio-access");
  a = await import("./admin-password");
});

describe("the studio sign-in", () => {
  it("is off until the office sets a password: nobody can sign in", () => {
    expect(s.studioPasswordSet()).toBe(false);
    expect(s.studioPasswordOk("anything-at-all")).toBe(false);
    expect(s.studioPasswordOk("")).toBe(false);
    expect(s.studioSessionKey()).toBeUndefined();
  });

  it("needs 8 characters and is never the office password", () => {
    expect(s.setStudioPassword("short")).toBe("short");
    expect(s.setStudioPassword("          ")).toBe("short");
    expect(s.setStudioPassword("office-password-1")).toBe("same");
    expect(s.studioPasswordSet()).toBe(false);
  });

  it("works with its own password and does not open the office", () => {
    expect(s.setStudioPassword("studio-password-1")).toBe("set");
    expect(s.studioPasswordOk("studio-password-1")).toBe(true);
    expect(s.studioPasswordOk("studio-password-2")).toBe(false);
    expect(a.passwordOk("studio-password-1")).toBe(false); // the office check does not take it
    expect(s.studioPasswordOk("office-password-1")).toBe(false); // and the studio check does not take the office's
  });

  it("signs with its own key: a studio cookie is never an office cookie, and the other way round", async () => {
    const studio = await createSession(s.studioSessionKey()!);
    expect(await verifySession(studio, s.studioSessionKey())).toBe(true);
    expect(await verifySession(studio, a.sessionKey())).toBe(false);
    const office = await createSession(a.sessionKey()!);
    expect(await verifySession(office, s.studioSessionKey())).toBe(false);
  });

  it("changing or switching it off signs the studio iPads out", async () => {
    const before = await createSession(s.studioSessionKey()!);
    expect(s.setStudioPassword("studio-password-2")).toBe("set");
    expect(await verifySession(before, s.studioSessionKey())).toBe(false);
    expect(s.studioPasswordOk("studio-password-1")).toBe(false);
    expect(s.studioPasswordOk("studio-password-2")).toBe(true);

    const second = await createSession(s.studioSessionKey()!);
    s.removeStudioPassword();
    expect(s.studioPasswordSet()).toBe(false);
    expect(await verifySession(second, s.studioSessionKey())).toBe(false);
    expect(s.studioPasswordOk("studio-password-2")).toBe(false);
  });
});
