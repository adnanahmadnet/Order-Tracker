import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let t: typeof import("./templates");
let o: typeof import("./orders");
let m: typeof import("./masters");
let sync: typeof import("./item-sync");
let rules: typeof import("./item-rules");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  t = await import("./templates");
  o = await import("./orders");
  m = await import("./masters");
  sync = await import("./item-sync");
  rules = await import("./item-rules");
});

const text = (key: string, label: string) => ({ key, label, type: "text" as const, required: "" as const, unit: "" });
function kind() {
  const main = t.createMainCategory("KF" + Math.random(), "#000000");
  t.createSubCategory(main, "Coat", "#111111");
  const tplId = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
  t.saveTemplate(tplId, t.rowsToFields([text("", "Fabric"), text("", "Collar")]), []);
  return tplId;
}
const order = (master: number, tplId: number, name: string) =>
  o.createOrder(
    { customerName: name, myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", masterId: master, details: "" },
    [{ templateId: tplId, label: "Coat", snapshot: t.templateForItem(tplId)!.snapshot, values: { fabric: "Silk", collar: "15" } }],
  );
const item = (id: number) => o.listItems(id)[0];
const labels = (id: number) => item(id).snapshot.fields.map((f) => f.label);

describe("the office can keep customers in progress as they are when an item form changes", () => {
  it("a kept customer keeps its form and answers through every later sync; new customers get the new form", () => {
    const tpl = kind();
    const master = m.createMaster({ name: "KF Master", pin: "1" });
    const old = order(master, tpl, "Old");
    expect(sync.followingCount({ templateId: tpl })).toBe(1);

    // the Collar box is deleted from the form and the office answers "No, keep them as they are"
    t.saveTemplate(tpl, t.rowsToFields([text("fabric", "Fabric")]), []);
    expect(sync.keepActiveItems({ templateId: tpl })).toBe(1);
    expect(item(old).keepForm).toBe(true);
    expect(sync.followingCount({ templateId: tpl })).toBe(0);

    // the safety-net syncs (Customers list, the customer's page) leave it alone
    expect(sync.syncActiveItems()).toBe(0);
    expect(sync.syncActiveItems({ orderId: old })).toBe(0);
    expect(labels(old)).toEqual(["Fabric", "Collar"]);
    expect(item(old).values.collar).toBe("15");

    // a customer made afterwards has the new form and follows it
    const fresh = order(master, tpl, "Fresh");
    expect(labels(fresh)).toEqual(["Fabric"]);

    // a later change answered "Yes" reaches the following customer only: the kept one stays kept
    t.saveTemplate(tpl, t.rowsToFields([text("fabric", "Fabric"), text("", "Lining")]), []);
    expect(sync.syncActiveItems({ templateId: tpl })).toBe(1);
    expect(labels(fresh)).toEqual(["Fabric", "Lining"]);
    expect(labels(old)).toEqual(["Fabric", "Collar"]);

    // "Update from the item" on the customer's page brings the kept one up to date, and it follows again
    expect(sync.refreshItemFromCategory(item(old).id)).toBe("ok");
    expect(item(old).keepForm).toBe(false);
    expect(labels(old)).toEqual(["Fabric", "Lining"]);
    expect(item(old).values.fabric).toBe("Silk");
  });

  it("only customers that would have changed are kept, and a renamed item type does not reach a kept one", () => {
    const tpl = kind();
    const master = m.createMaster({ name: "KF Master 2", pin: "1" });
    const a = order(master, tpl, "A");
    expect(sync.keepActiveItems({ templateId: tpl })).toBe(0); // nothing differs: nobody is kept
    expect(item(a).keepForm).toBe(false);

    const sub = t.getTemplate(tpl)!.sub;
    t.updateCategory(sub.id, "Long coat", sub.colour);
    expect(sync.keepActiveItems({ templateId: tpl })).toBe(1);
    sync.syncActiveItems();
    expect(item(a).label).toBe("Coat");
    expect(item(a).snapshot.templateName).toBe("Coat");

    // the name is put back: the copy is the same as the form again, so it simply follows again
    t.updateCategory(sub.id, "Coat", sub.colour);
    sync.syncActiveItems();
    expect(item(a).keepForm).toBe(false);
  });

  it("the Settings choice decides without asking; in ask mode the answer comes with the form", () => {
    const form = (v?: string) => {
      const f = new FormData();
      if (v) f.set("existing", v);
      return f;
    };
    expect(rules.itemRules()).toEqual(rules.DEFAULT_ITEM_RULES);
    expect(rules.existingChoice(form())).toBe("update");
    expect(rules.existingChoice(form("keep"))).toBe("keep");
    rules.saveItemRules({ update: "never" });
    expect(rules.existingChoice(form("update"))).toBe("keep");
    rules.saveItemRules({ update: "always", gap: "2.4", suggest: false });
    expect(rules.existingChoice(form("keep"))).toBe("update");
    expect(rules.itemRules()).toEqual({ update: "always", suggest: false, lengthCheck: true, gap: 2.5 });
    rules.saveItemRules({});
    expect(rules.itemRules()).toEqual(rules.DEFAULT_ITEM_RULES);
  });
});
