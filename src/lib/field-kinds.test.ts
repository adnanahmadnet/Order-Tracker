import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { eq } from "drizzle-orm";

process.env.DATABASE_URL = ":memory:";

let t: typeof import("./templates");
let o: typeof import("./orders");
let m: typeof import("./masters");
let sync: typeof import("./item-sync");
let items: typeof import("./items");
let kinds: typeof import("./field-kinds");
let dbm: typeof import("@/db");
let schema: typeof import("@/db/schema");

beforeAll(async () => {
  dbm = await import("@/db");
  migrate(dbm.db, { migrationsFolder: "./drizzle" });
  schema = await import("@/db/schema");
  t = await import("./templates");
  o = await import("./orders");
  m = await import("./masters");
  sync = await import("./item-sync");
  items = await import("./items");
  kinds = await import("./field-kinds");
});

describe("changing the kind of a box that customers already use", () => {
  it("a text box becomes a Design number box: same key, the typed number stays", () => {
    const main = t.createMainCategory("Men", "#000000");
    t.createSubCategory(main, "Sherwani", "#111111");
    const tplId = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
    const rows = [
      { key: "", label: "Design number", type: "text", required: "required", unit: "", who: "master", pictures: true },
      { key: "", label: "Chest", type: "number", required: "", unit: "inch" },
    ];
    t.saveTemplate(tplId, t.rowsToFields(rows), t.rowsToStages([{ key: "", label: "Cutting", photo: "none" }]));
    const before = t.templateForItem(tplId)!.snapshot;
    const dnKey = before.fields[0].key;

    const masterId = m.createMaster({ name: "Naeem", pin: "1234" });
    const orderId = o.createOrder(
      { customerName: "Bilal", myDueDate: "2027-03-10", karigarDueDate: "2027-03-05", masterId, details: "" },
      [{ templateId: tplId, label: "Sherwani", snapshot: before, values: { [dnKey]: "NS-1042", [before.fields[1].key]: "40" } }],
    );

    // the builder sends the saved rows back with the kind changed
    const changed = before.fields.map((f, i) => {
      const row = { key: f.key, label: f.label, type: f.type, required: f.required ? "required" : "", unit: f.unit ?? "", who: f.masterCanEdit ? "master" : "", pictures: !!f.pictures };
      if (i !== 0) return row;
      const p = kinds.kindPatch("designnumber");
      return { ...row, type: p.type, required: p.required ? "required" : "", who: p.masterCanEdit ? "master" : "", pictures: !!p.pictures };
    });
    const fields = t.rowsToFields(changed);
    expect(fields[0]).toEqual({ key: dnKey, label: "Design number", type: "designnumber", required: false });
    t.saveTemplate(tplId, fields, before.stages);

    expect(sync.syncActiveItems({ templateId: tplId })).toBe(1);
    const item = dbm.db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, orderId)).get()!;
    expect(item.snapshot.fields[0].type).toBe("designnumber");
    expect(item.values[dnKey]).toBe("NS-1042");
    expect(item.values[before.fields[1].key]).toBe("40");
    // and it is still there after the office saves the customer form again
    expect(items.cleanValues(item.snapshot.fields, item.values)[dnKey]).toBe("NS-1042");
  });

  it("only offers kinds that keep the text, and only for boxes that hold text", () => {
    expect(() => kinds.kindPatch("select")).toThrow();
    expect(() => kinds.kindPatch("picture")).toThrow();
    expect(kinds.canChangeKind("text")).toBe(true);
    expect(kinds.canChangeKind("select")).toBe(true);
    for (const type of ["picture", "heading", "color", "group"]) expect(kinds.canChangeKind(type)).toBe(false);
    for (const to of kinds.KEEP_KINDS) {
      const f = { key: "a", label: "A", type: to, required: false } as import("@/db/schema").FieldDef;
      expect(items.cleanValues([f], { a: "24 ready" }).a).toBe("24 ready");
    }
  });
});
