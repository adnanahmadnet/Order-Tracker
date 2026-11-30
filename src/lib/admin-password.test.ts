import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createSession, verifySession } from "./admin-session";

process.env.DATABASE_URL = ":memory:";
process.env.ADMIN_PASSWORD = "from-the-server";
process.env.SESSION_SECRET = "a-long-test-secret-0123456789";

let p: typeof import("./admin-password");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  p = await import("./admin-password");
});

describe("change password", () => {
  let oldSession = "";

  it("starts with the server password", async () => {
    expect(p.passwordOk("from-the-server")).toBe(true);
    expect(p.passwordOk("something-else")).toBe(false);
    oldSession = await createSession(p.sessionKey()!);
    expect(await verifySession(oldSession, p.sessionKey())).toBe(true);
  });

  it("needs the current password and a long enough new one", () => {
    expect(p.changePassword("something-else", "new-password-1")).toBe("wrong");
    expect(p.changePassword("", "new-password-1")).toBe("wrong");
    expect(p.changePassword("from-the-server", "short")).toBe("short");
    expect(p.changePassword("from-the-server", "          ")).toBe("short");
    expect(p.passwordOk("from-the-server")).toBe(true);
  });

  it("sets the new password and signs out earlier sign-ins", async () => {
    expect(p.changePassword("from-the-server", "new-password-1")).toBe("changed");
    expect(p.passwordOk("new-password-1")).toBe(true);
    expect(p.passwordOk("from-the-server")).toBe(false);
    expect(await verifySession(oldSession, p.sessionKey())).toBe(false);
    expect(await verifySession(await createSession(p.sessionKey()!), p.sessionKey())).toBe(true);
    expect(p.changePassword("from-the-server", "new-password-2")).toBe("wrong");
    expect(p.changePassword("new-password-1", "new-password-2")).toBe("changed");
    expect(p.passwordOk("new-password-2")).toBe(true);
  });

  it("goes back to the server password when that is changed on the server", async () => {
    process.env.ADMIN_PASSWORD = "changed-on-the-server";
    expect(p.passwordOk("changed-on-the-server")).toBe(true);
    expect(p.passwordOk("new-password-2")).toBe(false);
    expect(await verifySession(oldSession, p.sessionKey())).toBe(false);
  });

  it("has no session key without a long enough secret", () => {
    process.env.SESSION_SECRET = "short";
    expect(p.sessionKey()).toBeUndefined();
  });
});
