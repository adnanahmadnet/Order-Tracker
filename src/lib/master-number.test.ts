import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let o: typeof import("./orders");
let m: typeof import("./masters");
let n: typeof import("./master-number");
let notify: typeof import("./notify");
let print: typeof import("./print");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  o = await import("./orders");
  m = await import("./masters");
  n = await import("./master-number");
  notify = await import("./notify");
  print = await import("./print");
});

const order = (masterIds: number[], name: string, draft = false) =>
  o.createOrder({ customerName: name, myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", masterId: masterIds[0], masterIds, details: "" }, [], draft ? { draft: true } : undefined);

describe("each master counts his own orders from 1", () => {
  it("gives every master 1, 2, 3... in the order the orders were sent, with no missing numbers", () => {
    const a = m.createMaster({ name: "MN A", pin: "1" });
    const b = m.createMaster({ name: "MN B", pin: "1" });
    const a1 = order([a], "A first");
    const b1 = order([b], "B first");
    const a2 = order([a], "A second");
    const both = order([a, b], "Shared");
    const b2 = order([b], "B second");

    const seen = (master: number) => o.masterDashboard(master).active.map((x) => [x.customerName, x.orderNumber]);
    expect(seen(a)).toEqual([["A first", 1], ["A second", 2], ["Shared", 3]]);
    expect(seen(b)).toEqual([["B first", 1], ["Shared", 2], ["B second", 3]]);
    // one shared order, a different number for each master; the office keeps its own
    expect(n.orderMasterNumbers(both).map((x) => x.number)).toEqual([3, 2]);
    expect(o.masterOrder(a, a2)!.orderNumber).toBe(2);
    expect(o.masterOrder(b, b2)!.orderNumber).toBe(3);
    expect(o.getOrder(b2)!.orderNumber).not.toBe(3); // the office's number is untouched
    void a1;
    void b1;
  });

  it("keeps a number for good: a finished order does not free it, and the next order gets the next one", () => {
    const a = m.createMaster({ name: "MN Keep", pin: "1" });
    const first = order([a], "One");
    const second = order([a], "Two");
    expect(n.masterNumber(a, second)).toBe(2);
    o.setStatus(first, "cancelled");
    const third = order([a], "Three");
    expect(n.masterNumber(a, second)).toBe(2);
    expect(n.masterNumber(a, third)).toBe(3);
    expect(n.masterNumber(a, first)).toBe(1);
  });

  it("gives a draft no number until it is sent", () => {
    const a = m.createMaster({ name: "MN Draft", pin: "1" });
    const draft = order([a], "Later", true);
    const sent = order([a], "Now");
    expect(n.masterNumber(a, draft)).toBeNull();
    expect(n.masterNumber(a, sent)).toBe(1);
    o.sendOrder(draft);
    expect(n.masterNumber(a, draft)).toBe(2);
  });

  it("uses the master's number in his WhatsApp message and on his printout, the office's on the office printout", () => {
    const a = m.createMaster({ name: "MN Other", pin: "1" });
    const b = m.createMaster({ name: "MN Print", pin: "1" });
    order([a], "Filler 1");
    order([a], "Filler 2");
    const id = order([b], "Printed");
    const office = o.getOrder(id)!.orderNumber;
    expect(n.masterNumber(b, id)).toBe(1);
    expect(office).not.toBe(1);
    const text = decodeURIComponent(notify.orderNotices("new", id)[0].link);
    expect(text).toContain("#1 ");
    expect(text).not.toContain(`#${office}`);
    expect(print.buildPrintData(id, b)!.orderNumber).toBe(1);
    expect(print.buildPrintData(id)!.orderNumber).toBe(office);
  });

  it("shows his own numbers in the cart, the item list and My pending work", async () => {
    const t = await import("./templates");
    const ship = await import("./shipping");
    const search = await import("./item-search");
    const make = (steps: boolean) => {
      const main = t.createMainCategory("MN" + Math.random(), "#000000");
      t.createSubCategory(main, "Coat", "#111111");
      const id = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
      t.saveTemplate(id, t.rowsToFields([{ key: "", label: "Fabric", type: "text", required: "", unit: "" }]), t.rowsToStages(steps ? [{ key: "", label: "Making", photo: "none" }] : []));
      return id;
    };
    const other = m.createMaster({ name: "MN Busy", pin: "1" });
    const a = m.createMaster({ name: "MN Cart", pin: "1" });
    order([other], "Someone else");
    const item = (tpl: number) => [{ templateId: tpl, label: "Coat", snapshot: t.templateForItem(tpl)!.snapshot, values: { fabric: "Silk" } }];
    const input = (name: string) => ({ customerName: name, myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", masterId: a, details: "" });
    o.createOrder(input("Ready"), item(make(false))); // no steps: in the cart at once
    o.createOrder(input("To make"), item(make(true)));
    expect(ship.cartCandidates(a).map((c) => [c.customerName, c.orderNumber])).toEqual([["Ready", 1]]);
    expect(search.masterItemRows(a).map((r) => [r.customerName, r.orderNumber])).toEqual([["Ready", 1], ["To make", 2]]);
    expect(search.pendingWork(a).map((r) => [r.customerName, r.orderNumber])).toEqual([["To make", 2]]);
    expect(search.itemRows(a).map((r) => r.orderNumber)).not.toContain(1); // the office's own list keeps the office numbers
  });
});

describe("the office's order number starts again each New Year", () => {
  it("gives 1 to the first customer of a new year, and keeps counting within the year", async () => {
    const { db } = await import("@/db");
    const { orders } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    const { orderNo } = await import("./order-no");
    const a = m.createMaster({ name: "NY", pin: "1" });
    const before = o.getOrder(order([a], "This year"))!.orderNumber;
    expect(o.getOrder(order([a], "Same year"))!.orderNumber).toBe(before + 1);
    // every customer so far is moved to last year: the next one is the first of the new year
    const lastYear = new Date(new Date().getFullYear() - 1, 5, 1);
    db.update(orders).set({ createdAt: lastYear }).run();
    const first = order([a], "New year");
    expect(o.getOrder(first)!.orderNumber).toBe(1);
    expect(o.getOrder(order([a], "New year 2"))!.orderNumber).toBe(2);
    // an earlier year's number is written with its year, so two number 1s cannot be mixed up
    const old = db.select().from(orders).where(eq(orders.customerName, "This year")).get()!;
    expect(orderNo(old.orderNumber, old.createdAt)).toBe(`#${old.orderNumber} (${lastYear.getFullYear()})`);
    expect(orderNo(1, o.getOrder(first)!.createdAt)).toBe("#1");
    // a master's own numbers do not start again
    expect(n.masterNumber(a, first)).toBe(3);
  });
});
