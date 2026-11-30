import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let t: typeof import("./templates");
let o: typeof import("./orders");
let m: typeof import("./masters");
let q: typeof import("./item-search");
let h: typeof import("./history");
let s: typeof import("./stages");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  t = await import("./templates");
  o = await import("./orders");
  m = await import("./masters");
  q = await import("./item-search");
  h = await import("./history");
  s = await import("./stages");
});

describe("finishing the next step from My pending work", () => {
  it("offers Mark complete only when the step can really be finished, then shows the next step", () => {
    const main = t.createMainCategory("Men", "#000000");
    t.createSubCategory(main, "Kurta", "#111111");
    const tplId = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
    t.saveTemplate(tplId, [], t.rowsToStages([{ key: "", label: "Cutting", photo: "none" }, { key: "", label: "Stitching", photo: "upload" }]));
    const master = m.createMaster({ name: "Naeem", pin: "1" });
    const id = o.createOrder(
      { customerName: "Zia", myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", masterId: master, details: "" },
      [{ templateId: tplId, label: "Kurta", snapshot: t.templateForItem(tplId)!.snapshot, values: {} }],
    );

    // not confirmed yet: no button (the card asks him to open the order first)
    expect(q.pendingWork(master)[0]).toMatchObject({ stepLabel: "Cutting", canComplete: false });
    h.confirmOrder(master, id);
    const first = q.pendingWork(master)[0];
    expect(first).toMatchObject({ stepLabel: "Cutting", canComplete: true, blocked: null });

    expect(s.completeStage({ by: "master", masterId: master }, first.itemId, first.stepKey)).toEqual({ ok: true });
    // the next step needs a photo first
    expect(q.pendingWork(master)[0]).toMatchObject({ stepLabel: "Stitching", canComplete: false, blocked: "photo" });
  });
});
