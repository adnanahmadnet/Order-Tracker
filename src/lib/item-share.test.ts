import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

// real files in a folder of our own: never data/app.db
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "item-share-test-"));
process.env.DATABASE_URL = path.join(dir, "app.db");
process.env.UPLOAD_DIR = path.join(dir, "uploads");
process.env.ADMIN_PASSWORD = "main-password-1";
process.env.SESSION_SECRET = "a-long-secret-for-the-tests-0123456789";

const flag = globalThis as unknown as { __workspaceServer?: boolean };

const { db, closeDb } = await import("@/db");
const { createMainCategory, createSubCategory, listCategoryTree, saveTemplate, templateIdOf } = await import("./templates");
const { createWorkflow } = await import("./workflows");
const { createWorkspace, inWorkspace } = await import("./workspaces");
const { copyItemsToWorkspace } = await import("./item-share");

let code = "";
let men = 0;
let kurta = 0;
const fields = [{ key: "chest", label: "Chest", type: "number", unit: "inch", required: true }] as never;
const stages = [{ key: "cut", label: "Cutting", photo: "none" }] as never;

beforeAll(() => {
  migrate(db, { migrationsFolder: "./drizzle" });
  flag.__workspaceServer = true;
  const made = createWorkspace({ name: "Ladies", password: "ladies-password-1" });
  if (!made.ok) throw new Error(made.error);
  code = made.code;
  men = createMainCategory("Men", "#112233");
  kurta = createSubCategory(men, "Kurta", "#445566", "kurta");
  saveTemplate(templateIdOf(kurta)!, fields, stages, null);
  createSubCategory(men, "Shoes", "#778899");
});

afterAll(() => {
  flag.__workspaceServer = undefined;
  for (const c of ["", code]) closeDb(c);
  fs.rmSync(dir, { recursive: true, force: true });
});

const there = () => inWorkspace(code, () => listCategoryTree());

describe("copying items to another workspace", () => {
  it("refuses the same workspace, an unknown one, and an item that is not there", () => {
    expect(copyItemsToWorkspace({ itemId: kurta }, "")).toEqual({ ok: false, error: "same" });
    expect(copyItemsToWorkspace({ itemId: kurta }, "nope")).toEqual({ ok: false, error: "unknown" });
    expect(copyItemsToWorkspace({ itemId: 9999 }, code)).toEqual({ ok: false, error: "not-found" });
    expect(copyItemsToWorkspace({ itemId: men }, code)).toEqual({ ok: false, error: "not-found" }); // a group is not an item
    expect(there()).toHaveLength(0);
  });

  it("one item: makes its group there, with the form, steps and kind; the original stays", () => {
    expect(copyItemsToWorkspace({ itemId: kurta }, code)).toEqual({ ok: true, copied: 1, skipped: 0 });
    const tree = there();
    expect(tree.map((m) => [m.name, m.colour])).toEqual([["Men", "#112233"]]);
    expect(tree[0].subs.map((s) => s.name)).toEqual(["Kurta"]);
    const t = tree[0].subs[0].template;
    expect(t.fields.map((f) => f.key)).toEqual(["chest"]);
    expect(t.stages.map((s) => s.label)).toEqual(["Cutting"]);
    expect(t.kind).toBe("kurta");
    expect(listCategoryTree()[0].subs.map((s) => s.name).sort()).toEqual(["Kurta", "Shoes"]);
  });

  it("a whole group: adds what is missing to the group of the same name, and never copies an item twice", () => {
    expect(copyItemsToWorkspace({ groupId: men }, code)).toEqual({ ok: true, copied: 1, skipped: 1 });
    expect(copyItemsToWorkspace({ groupId: men }, code)).toEqual({ ok: true, copied: 0, skipped: 2 });
    expect(copyItemsToWorkspace({ itemId: kurta }, code)).toEqual({ ok: true, copied: 0, skipped: 1 });
    const tree = there();
    expect(tree).toHaveLength(1);
    expect(tree[0].subs.map((s) => s.name)).toEqual(["Kurta", "Shoes"]);
  });

  it("an item on saved steps keeps the steps as its own, with no link to this workspace's list", () => {
    const wf = createWorkflow("Garment", [{ key: "st", label: "Stitching", photo: "none" }] as never);
    const coat = createSubCategory(men, "Coat", "#000000");
    saveTemplate(templateIdOf(coat)!, fields, [], wf);
    expect(copyItemsToWorkspace({ itemId: coat }, code)).toMatchObject({ ok: true, copied: 1 });
    const t = there()[0].subs.find((s) => s.name === "Coat")!.template;
    expect(t.stages.map((s) => s.label)).toEqual(["Stitching"]);
    expect(t.workflowId).toBeNull();
  });
});
