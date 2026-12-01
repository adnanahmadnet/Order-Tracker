import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let t: typeof import("./templates");
let o: typeof import("./orders");
let m: typeof import("./masters");
let q: typeof import("./item-search");
let p: typeof import("./print");
let items: typeof import("./items");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  t = await import("./templates");
  o = await import("./orders");
  m = await import("./masters");
  q = await import("./item-search");
  p = await import("./print");
  items = await import("./items");
});

describe("an item with its own design number (a second Sherwani for the same customer)", () => {
  it("shows its own number; an item without one shows the order's", () => {
    const main = t.createMainCategory("Men", "#000000");
    t.createSubCategory(main, "Sherwani", "#111111");
    const tplId = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
    t.saveTemplate(tplId, [{ key: "dn", label: "Design number", type: "designnumber", required: false }], t.rowsToStages([{ key: "", label: "Cutting", photo: "none" }]));
    const snapshot = t.templateForItem(tplId)!.snapshot;
    const master = m.createMaster({ name: "Naeem", pin: "1" });
    const id = o.createOrder(
      { customerName: "Samir", myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", masterId: master, details: "", designNumber: "1992" },
      [
        { templateId: tplId, label: "Sherwani 1", snapshot, values: {} },
        { templateId: tplId, label: "Sherwani 2", snapshot, values: { dn: "1991 Spiderman" } },
      ],
    );

    expect(q.itemRows(master).map((r) => r.designNumber)).toEqual(["1992", "1991 Spiderman"]);
    // the pending card is headed by the order's number; the other item says its own
    expect(q.pendingWork(master).map((s) => [s.designNumber, s.ownDesign])).toEqual([["1992", null], ["1992", "1991 Spiderman"]]);
    expect(p.buildPrintData(id)!.sheets[0].design).toBe("1992, 1991 Spiderman");

    // the Customers list shows the TOP item's number; a top item without one falls back to the order's
    expect(o.listAdminOrders({ view: "active" })[0].topDesign).toBe("1992");
    const flipped = o.createOrder(
      { customerName: "Top", myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", masterId: master, details: "" },
      [{ templateId: tplId, label: "Sherwani", snapshot, values: { dn: "1991 Spiderman" } }, { templateId: tplId, label: "Sherwani 2", snapshot, values: { dn: "7" } }],
    );
    expect(o.listAdminOrders({ view: "active" }).find((r) => r.id === flipped)!.topDesign).toBe("1991 Spiderman");
    const listed = o.listAdminOrders({ view: "active" }).find((r) => r.id === flipped)!.designs;
    expect(listed.map((d) => d.design)).toEqual(["1991 Spiderman", "7"]);
    expect(listed[1].items).toEqual([{ id: o.listItems(flipped)[1].id, label: "Sherwani 2" }]); // which item to open
    expect(o.listAdminOrders({ view: "active" })[0].designs.map((d) => d.design)).toEqual(["1992", "1991 Spiderman"]); // each once, top first
    // switched off on the Customers list: the next item counts as the top, and a number still on another item stays
    const [first, second] = o.listItems(flipped).map((i) => i.id);
    const edit = { customerName: "Top", myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", masterId: master, details: "" };
    const onList = () => o.listAdminOrders({ view: "active" }).find((r) => r.id === flipped)!;
    const told = o.getOrder(flipped)!.changedForMasterAt;
    o.updateOrder(flipped, edit, new Map(), new Map([[first, true]]));
    expect([onList().topDesign, onList().designs.map((d) => d.design)]).toEqual(["7", ["7"]]);
    expect(o.getOrder(flipped)!.changedForMasterAt).toEqual(told); // the master is not told
    o.updateOrder(flipped, edit); // a save without the switch leaves it as it was
    expect(onList().topDesign).toBe("7");
    o.updateOrder(flipped, edit, new Map(), new Map([[first, true], [second, true]]));
    expect([onList().topDesign, onList().designs]).toEqual([null, []]);
    const twins = o.createOrder(
      { ...edit, customerName: "Twins" },
      [
        { templateId: tplId, label: "Sherwani 1", snapshot, values: { dn: "Spider" }, hideDesign: true },
        { templateId: tplId, label: "Sherwani 2", snapshot, values: { dn: "spider" } },
        { templateId: tplId, label: "Sherwani 3", snapshot, values: { dn: "SPIDER" } },
      ],
    );
    // the master sees the same number as the Customers list
    expect(o.masterDashboard(master).active.find((r) => r.id === twins)!.designs[0].design).toBe("spider");
    expect(items.orderDesigns(o.listItems(twins), null).map((d) => d.design)).toEqual(["spider"]);
    expect(q.pendingWork(master).filter((s) => s.orderId === twins).map((s) => [s.designNumber, s.ownDesign])).toEqual([["spider", null], ["spider", null], ["spider", null]]);
    expect(items.orderDesigns(o.listItems(flipped), null)).toEqual([]); // every item switched off
    // two numbers show on the master's screens as on the Customers list
    const pair = o.createOrder({ ...edit, customerName: "Two" }, [{ templateId: tplId, label: "A", snapshot, values: { dn: "1234" } }, { templateId: tplId, label: "B", snapshot, values: { dn: "5678" } }]);
    const office = o.listAdminOrders({ view: "active" }).find((r) => r.id === pair)!.designs;
    expect(office.map((d) => d.design)).toEqual(["1234", "5678"]);
    expect(o.masterDashboard(master).active.find((r) => r.id === pair)!.designs).toEqual(office);
    expect(q.pendingWork(master).find((s) => s.orderId === pair)!.designs).toEqual(office);
    o.setStatus(pair, "cancelled");
    const once = o.listAdminOrders({ view: "active" }).find((r) => r.id === twins)!.designs;
    expect(once.map((d) => [d.design, d.items.map((i) => i.label)])).toEqual([["spider", ["Sherwani 2", "Sherwani 3"]]]); // the same number once
    o.setStatus(twins, "cancelled");
    o.setStatus(flipped, "cancelled"); // out of the way of the checks below
    expect(items.itemDesign(snapshot.fields, { dn: "  " }, "1992")).toBe("1992"); // an empty box falls back
    expect(items.itemDesign([], {}, null)).toBeNull();

    // the client's form: an automatic box still holding the order's number AND a typed "Design number" box
    const two = [
      { key: "auto", type: "designnumber", label: "Design number" },
      { key: "typed", type: "text", label: "Design number" },
      { key: "notes", type: "longtext", label: "Design notes" },
    ];
    expect(items.itemDesign(two, { auto: "1992", typed: "1991 Spiderman", notes: "x" }, "1992")).toBe("1991 Spiderman");
    expect(items.itemDesign(two, { auto: "1992", typed: "1992 Moghul" }, "1992")).toBe("1992 Moghul");
    expect(items.itemDesign(two, { auto: "1993", typed: "1992" }, "1992")).toBe("1993"); // whichever box differs
    expect(items.itemDesign(two, { auto: "1992", typed: "", notes: "x" }, "1992")).toBe("1992"); // "Design notes" is not a number box
  });
});
