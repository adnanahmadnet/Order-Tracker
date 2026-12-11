import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let t: typeof import("./templates");
let o: typeof import("./orders");
let m: typeof import("./masters");
let s: typeof import("./stages");
let sync: typeof import("./item-sync");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  t = await import("./templates");
  o = await import("./orders");
  m = await import("./masters");
  s = await import("./stages");
  sync = await import("./item-sync");
});

function kind() {
  const main = t.createMainCategory("AS" + Math.random(), "#000000");
  t.createSubCategory(main, "Coat", "#111111");
  const tplId = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
  t.saveTemplate(tplId, t.rowsToFields([{ key: "", label: "Fabric", type: "text", required: "", unit: "" }]), t.rowsToStages([{ key: "", label: "Making", photo: "none" }]));
  return tplId;
}
const order = (master: number, tplId: number, name: string) =>
  o.createOrder(
    { customerName: name, myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", masterId: master, details: "" },
    [{ templateId: tplId, label: "Coat", snapshot: t.templateForItem(tplId)!.snapshot, values: { fabric: "Silk" } }],
  );

describe("customers in progress follow their item automatically", () => {
  it("updates active customers when the item changes, keeps what is filled in, and leaves closed ones alone", () => {
    const tpl = kind();
    const master = m.createMaster({ name: "AS Master", pin: "1" });
    const live = order(master, tpl, "Live");
    const closed = order(master, tpl, "Closed");
    o.setStatus(closed, "cancelled");

    // the item gets a new field and a new step
    t.saveTemplate(
      tpl,
      t.rowsToFields([
        { key: "fabric", label: "Fabric", type: "text", required: "", unit: "" },
        { key: "", label: "Lining", type: "text", required: "", unit: "" },
      ]),
      t.rowsToStages([{ key: "making", label: "Making", photo: "none" }, { key: "", label: "Final check", photo: "none" }]),
    );
    const item = (id: number) => o.listItems(id)[0];
    expect(item(live).snapshot.fields).toHaveLength(1); // still the old copy until the sync

    expect(sync.syncActiveItems({ templateId: tpl })).toBe(1); // only the active customer
    expect(item(live).snapshot.fields.map((f) => f.label)).toEqual(["Fabric", "Lining"]);
    expect(item(live).values.fabric).toBe("Silk"); // what was filled in stays
    expect(s.itemStageViews(item(live).id).map((x) => x.label)).toEqual(["Making", "Final check"]);
    expect(item(closed).snapshot.fields).toHaveLength(1); // the cancelled customer is not touched

    expect(sync.syncActiveItems({ templateId: tpl })).toBe(0); // nothing left to do
    expect(sync.syncActiveItems()).toBe(0);
  });

  it("can catch up one customer", () => {
    const tpl = kind();
    const master = m.createMaster({ name: "AS Two", pin: "2" });
    const a = order(master, tpl, "A");
    const b = order(master, tpl, "B");
    t.saveTemplate(tpl, t.rowsToFields([{ key: "fabric", label: "Fabric", type: "text", required: "", unit: "" }, { key: "", label: "Buttons", type: "text", required: "", unit: "" }]), t.rowsToStages([{ key: "making", label: "Making", photo: "none" }]));
    expect(sync.syncActiveItems({ orderId: a })).toBe(1);
    expect(o.listItems(a)[0].snapshot.fields).toHaveLength(2);
    expect(o.listItems(b)[0].snapshot.fields).toHaveLength(1); // the other customer waits for its own turn
  });

  it("a renamed heading or box reaches the customer and what was typed stays", () => {
    const main = t.createMainCategory("AS" + Math.random(), "#000000");
    t.createSubCategory(main, "Coat", "#111111");
    const tpl = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
    const steps = t.rowsToStages([{ key: "", label: "Making", photo: "none" }]);
    t.saveTemplate(tpl, t.rowsToFields([{ key: "", label: "Bottoms", type: "heading", required: "", unit: "" }, { key: "", label: "Bottom style", type: "text", required: "", unit: "" }]), steps);
    const fields = t.templateForItem(tpl)!.snapshot.fields;
    const master = m.createMaster({ name: "AS Three", pin: "3" });
    const id = o.createOrder(
      { customerName: "Renamed", myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", masterId: master, details: "" },
      [{ templateId: tpl, label: "Coat", snapshot: t.templateForItem(tpl)!.snapshot, values: { [fields[1].key]: "Straight" } }],
    );
    // same keys, new names
    t.saveTemplate(tpl, t.rowsToFields([{ key: fields[0].key, label: "Trouser style", type: "heading", required: "", unit: "" }, { key: fields[1].key, label: "Trouser cut", type: "text", required: "", unit: "" }]), steps);
    expect(sync.syncActiveItems({ templateId: tpl })).toBe(1);
    const item = o.listItems(id)[0];
    expect(item.snapshot.fields.map((f) => f.label)).toEqual(["Trouser style", "Trouser cut"]);
    expect(item.values[fields[1].key]).toBe("Straight");
  });

  it("a renamed item type or group reaches the customer; a name the office typed stays", () => {
    const main = t.createMainCategory("ASGroup" + Math.random(), "#000000");
    t.createSubCategory(main, "Bottoms", "#111111");
    const sub = t.listCategoryTree().find((c) => c.id === main)!.subs[0];
    const tpl = sub.template.id;
    t.saveTemplate(tpl, t.rowsToFields([{ key: "", label: "Fabric", type: "text", required: "", unit: "" }]), t.rowsToStages([{ key: "", label: "Making", photo: "none" }]));
    const snap = () => t.templateForItem(tpl)!.snapshot;
    const master = m.createMaster({ name: "AS Four", pin: "4" });
    const mk = (labels: string[]) =>
      o.createOrder(
        { customerName: "Named", myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", masterId: master, details: "" },
        labels.map((label) => ({ templateId: tpl, label, snapshot: snap(), values: { fabric: "Silk" } })),
      );
    const live = mk(["Bottoms", "Bottoms 2", "Groom pants"]);
    const closed = mk(["Bottoms"]);
    o.setStatus(closed, "cancelled");

    t.updateCategory(sub.id, "Trouser style", "#222222");
    expect(sync.syncActiveItems({ templateId: tpl })).toBe(0); // a name change is quiet: the master is not told
    const items = o.listItems(live);
    expect(items.map((i) => i.label)).toEqual(["Trouser style", "Trouser style 2", "Groom pants"]);
    expect(items[0].snapshot.templateName).toBe("Trouser style");
    expect(items[0].snapshot.path.endsWith(" > Trouser style")).toBe(true);
    expect(items.map((i) => i.values.fabric)).toEqual(["Silk", "Silk", "Silk"]);
    expect(o.listItems(closed)[0].label).toBe("Bottoms"); // a closed customer keeps its copy

    t.updateCategory(main, "Menswear new", "#000000");
    sync.syncActiveItems();
    expect(o.listItems(live)[0].snapshot.path).toBe("Menswear new > Trouser style");
  });
});
