import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

// real files in a folder of our own: never data/app.db
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "workspaces-test-"));
process.env.DATABASE_URL = path.join(dir, "app.db");
process.env.UPLOAD_DIR = path.join(dir, "uploads");
process.env.ADMIN_PASSWORD = "main-password-1";
process.env.SESSION_SECRET = "a-long-secret-for-the-tests-0123456789";

const flag = globalThis as unknown as { __workspaceServer?: boolean };

const { db, dbFor, closeDb } = await import("@/db");
const { masters } = await import("@/db/schema");
const { createMaster } = await import("./masters");
const storage = await import("./storage");
const { passwordOk, sessionKey, changePassword } = await import("./admin-password");
const { adminCookie } = await import("./admin-session");
const { studioCookie } = await import("./studio-access");
const { newToken, isLocked, recordFailure } = await import("./pin");
const { posConnected } = await import("./salesplay");
const { currentWorkspace, workspaceStore } = await import("./workspace-context");
const { changeWorkspacePassword, createWorkspace, deleteWorkspace, inWorkspace, listWorkspaces, renameWorkspace, workspaceExists, workspacePasswordOk } = await import("./workspaces");

let code = "";
const opened: string[] = [];

beforeAll(() => {
  migrate(db, { migrationsFolder: "./drizzle" });
  flag.__workspaceServer = true;
  const made = createWorkspace({ name: "Second shop", password: "second-password-1" });
  if (!made.ok) throw new Error(made.error);
  code = made.code;
  opened.push(code);
});

afterAll(() => {
  flag.__workspaceServer = undefined;
  for (const c of ["", ...opened]) closeDb(c);
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("workspaces", () => {
  it("a new workspace has its own files and is listed", () => {
    expect(code).toMatch(/^[a-z0-9]{4}$/);
    expect(fs.existsSync(path.join(dir, "workspaces", code, "app.db"))).toBe(true);
    expect(listWorkspaces().map((w) => w.name)).toEqual(["Main", "Second shop"]);
    expect(listWorkspaces().find((w) => w.current)?.code).toBe("");
    expect(inWorkspace(code, () => listWorkspaces().find((w) => w.current)?.code)).toBe(code);
    expect(JSON.parse(fs.readFileSync(path.join(dir, "workspaces.json"), "utf8")).list[0].code).toBe(code);
  });

  it("it starts empty and what is made in one is not in the other", () => {
    expect(inWorkspace(code, () => db.select().from(masters).all())).toEqual([]);
    createMaster({ name: "Main master", pin: "1111" });
    inWorkspace(code, () => createMaster({ name: "Second master", pin: "2222" }));
    expect(db.select().from(masters).all().map((m) => m.name)).toEqual(["Main master"]);
    const there = inWorkspace(code, () => db.select().from(masters).all());
    expect(there.map((m) => m.name)).toEqual(["Second master"]);
    // its link carries the workspace; the main one's does not
    expect(there[0].token.startsWith(`${code}.`)).toBe(true);
    expect(db.select().from(masters).all()[0].token).not.toContain(".");
  });

  it("stays in its workspace across awaits and in a transaction", async () => {
    const names = await inWorkspace(code, async () => {
      await new Promise((r) => setTimeout(r, 5));
      return db.transaction((tx) => tx.select().from(masters).all().map((m) => m.name));
    });
    expect(names).toEqual(["Second master"]);
    expect(currentWorkspace()).toBe("");
  });

  it("files are kept apart", async () => {
    await inWorkspace(code, () => storage.save("orders/1/a.txt", Buffer.from("second")));
    expect(fs.readFileSync(path.join(dir, "workspaces", code, "uploads", "orders", "1", "a.txt"), "utf8")).toBe("second");
    expect(await storage.get("orders/1/a.txt")).toBeNull();
    expect((await inWorkspace(code, () => storage.get("orders/1/a.txt")))?.toString()).toBe("second");
    await expect(inWorkspace(code, () => storage.get("../../../app.db"))).resolves.toBeNull();
  });

  it("each has its own password, sign-in key and cookies", () => {
    expect(passwordOk("main-password-1")).toBe(true);
    expect(passwordOk("second-password-1")).toBe(false);
    expect(inWorkspace(code, () => passwordOk("second-password-1"))).toBe(true);
    expect(inWorkspace(code, () => passwordOk("main-password-1"))).toBe(false); // the server's password never opens it
    const mainKey = sessionKey();
    const otherKey = inWorkspace(code, () => sessionKey());
    expect(mainKey && otherKey && mainKey !== otherKey).toBe(true);
    expect(adminCookie()).toBe("admin_session");
    expect(inWorkspace(code, () => adminCookie())).toBe(`admin_session_${code}`);
    expect(inWorkspace(code, () => studioCookie())).toBe(`studio_session_${code}`);
    // changing it there works and leaves the main one alone
    expect(inWorkspace(code, () => changePassword("second-password-1", "second-password-2"))).toBe("changed");
    expect(inWorkspace(code, () => passwordOk("second-password-2"))).toBe(true);
    expect(inWorkspace(code, () => sessionKey())).not.toBe(otherKey);
    expect(passwordOk("main-password-1")).toBe(true);
  });

  it("wrong tries are counted per workspace, and the POS belongs to the main one only", () => {
    for (let i = 0; i < 5; i++) inWorkspace(code, () => recordFailure("admin:1.2.3.4"));
    expect(inWorkspace(code, () => isLocked("admin:1.2.3.4"))).toBe(true);
    expect(isLocked("admin:1.2.3.4")).toBe(false);
    process.env.SALESPLAY_TOKEN = "key";
    expect(posConnected()).toBe(true);
    expect(inWorkspace(code, () => posConnected())).toBe(false);
    delete process.env.SALESPLAY_TOKEN;
  });

  it("a code that does not exist is the main workspace and never makes a file", () => {
    for (const bad of ["zzzz", "../x", "ZZZZ", "abcde", "a.b."]) {
      expect(workspaceExists(bad)).toBe(false);
      expect(workspaceStore.run({ code: bad }, () => currentWorkspace())).toBe("");
      expect(workspaceStore.run({ code: bad }, () => db.select().from(masters).all().map((m) => m.name))).toEqual(["Main master"]);
      expect(workspaceStore.run({ code: bad }, () => newToken())).not.toContain(".");
      expect(() => dbFor(bad)).toThrow();
    }
    expect(fs.readdirSync(path.join(dir, "workspaces"))).toEqual([code]);
    expect(fs.existsSync(path.join(dir, "x"))).toBe(false);
  });

  it("refuses a bad name, a taken name, a short password, and everything without the start script", () => {
    expect(createWorkspace({ name: "  ", password: "long-enough-1" })).toEqual({ ok: false, error: "name" });
    expect(createWorkspace({ name: "x".repeat(41), password: "long-enough-1" })).toEqual({ ok: false, error: "name" });
    expect(createWorkspace({ name: "second SHOP", password: "long-enough-1" })).toEqual({ ok: false, error: "taken" });
    expect(createWorkspace({ name: "main", password: "long-enough-1" })).toEqual({ ok: false, error: "taken" });
    expect(createWorkspace({ name: "Third", password: "short" })).toEqual({ ok: false, error: "short" });
    flag.__workspaceServer = undefined;
    expect(createWorkspace({ name: "Third", password: "long-enough-1" })).toEqual({ ok: false, error: "off" });
    flag.__workspaceServer = true;
    expect(fs.readdirSync(path.join(dir, "workspaces"))).toEqual([code]);
  });

  it("can be renamed, the main one too", () => {
    expect(renameWorkspace(code, "Main")).toEqual({ ok: false, error: "taken" });
    expect(renameWorkspace("zzzz", "Ghost")).toEqual({ ok: false, error: "unknown" });
    expect(renameWorkspace(code, "Ladies")).toEqual({ ok: true });
    expect(renameWorkspace("", "Menswear")).toEqual({ ok: true });
    expect(listWorkspaces().map((w) => w.name)).toEqual(["Menswear", "Ladies"]);
  });

  it("its password is changed only with its current one, and every sign-in key of it is new", () => {
    const before = inWorkspace(code, () => sessionKey());
    expect(changeWorkspacePassword(code, "not-the-password", "third-password-3")).toBe("wrong");
    expect(changeWorkspacePassword(code, "main-password-1", "third-password-3")).toBe("wrong"); // the main one's is no help
    expect(changeWorkspacePassword(code, "second-password-2", "short")).toBe("short");
    expect(changeWorkspacePassword("zzzz", "x", "third-password-3")).toBe("unknown");
    expect(changeWorkspacePassword(code, "second-password-2", "third-password-3")).toBe("changed");
    expect(workspacePasswordOk(code, "third-password-3")).toBe(true);
    expect(workspacePasswordOk(code, "second-password-2")).toBe(false);
    expect(inWorkspace(code, () => sessionKey())).not.toBe(before);
    expect(passwordOk("main-password-1")).toBe(true);
  });

  it("is deleted only with its own password; its files are put away and nothing of it opens again", () => {
    expect(deleteWorkspace("", "main-password-1")).toEqual({ ok: false, error: "main" });
    expect(deleteWorkspace("zzzz", "x")).toEqual({ ok: false, error: "unknown" });
    expect(deleteWorkspace(code, "main-password-1")).toEqual({ ok: false, error: "wrong" });
    expect(workspaceExists(code)).toBe(true);

    const token = inWorkspace(code, () => db.select().from(masters).all()[0].token);
    expect(deleteWorkspace(code, "third-password-3")).toEqual({ ok: true });
    expect(workspaceExists(code)).toBe(false);
    expect(listWorkspaces().map((w) => w.name)).toEqual(["Menswear"]);
    expect(() => dbFor(code)).toThrow();
    // a request that still carries its code (an old link, an old cookie) is the main workspace now
    expect(inWorkspace(code, () => db.select().from(masters).all().map((m) => m.name))).toEqual(["Main master"]);
    expect(db.select().from(masters).all().some((m) => m.token === token)).toBe(false);
    expect(workspacePasswordOk(code, "third-password-3")).toBe(false);
    // kept, out of the way
    expect(fs.existsSync(path.join(dir, "workspaces", code))).toBe(false);
    const kept = fs.readdirSync(path.join(dir, "workspaces-deleted"));
    expect(kept.length).toBe(1);
    expect(kept[0].startsWith(`${code}-`)).toBe(true);
    expect(fs.existsSync(path.join(dir, "workspaces-deleted", kept[0], "app.db"))).toBe(true);
    expect(JSON.parse(fs.readFileSync(path.join(dir, "workspaces.json"), "utf8")).list).toEqual([]);
    // the name is free again
    const again = createWorkspace({ name: "Ladies", password: "fourth-password-4" });
    expect(again.ok).toBe(true);
    if (again.ok) opened.push(again.code);
  });
});
