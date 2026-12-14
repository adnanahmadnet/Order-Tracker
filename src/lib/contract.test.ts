import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import type { FieldDef } from "@/db/schema";

process.env.DATABASE_URL = ":memory:";

let c: typeof import("./contract");
let ct: typeof import("./contract-template");
let t: typeof import("./templates");
let o: typeof import("./orders");
let m: typeof import("./masters");
let d: typeof import("./desk");
let sync: typeof import("./item-sync");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  c = await import("./contract");
  ct = await import("./contract-template");
  t = await import("./templates");
  o = await import("./orders");
  m = await import("./masters");
  d = await import("./desk");
  sync = await import("./item-sync");
});

const FIELDS: FieldDef[] = [
  { key: "dn", label: "Design number", type: "designnumber", required: false },
  { key: "due", label: "Delivery date", type: "deliverydate", required: false }, // holds the Karigar due date
  { key: "secret", label: "Office note", type: "text", required: false, contract: false },
  { key: "h", label: "Measurements", type: "heading", required: false },
  { key: "chest", label: "Chest", type: "number", required: false, unit: "inch" },
  { key: "len", label: "Length", type: "number", required: false, unit: "inch" },
  { key: "h2", label: "Extras", type: "heading", required: false },
  { key: "empty", label: "Buttons", type: "text", required: false },
];

function makeOrder(opts: { draft?: boolean; name?: string } = {}) {
  const main = t.createMainCategory(`Men ${Math.random()}`, "#000000");
  t.createSubCategory(main, "Sherwani", "#111111");
  const tplId = t.listCategoryTree().find((x) => x.id === main)!.subs[0].template.id;
  t.saveTemplate(tplId, FIELDS, []);
  const snapshot = t.templateForItem(tplId)!.snapshot;
  const masterId = m.createMaster({ name: "Naeem", pin: "1" });
  const desk = d.cleanDesk({ firstName: "Sara", lastName: "Khan", email: "sara@example.com", phone: "7135550123", consent: true });
  if (!("value" in desk)) throw new Error("desk");
  const id = o.createOrder(
    { customerName: opts.name ?? "Sara Khan", myDueDate: "2027-03-01", karigarDueDate: "2027-02-20", eventDate: "2027-03-10", masterId, details: "Call before delivery", deskCustomerId: d.addDeskCustomer(desk.value) },
    [{ templateId: tplId, label: "Sherwani", snapshot, values: { dn: "NS-1", secret: "paid cash", chest: "40", len: "42", len__note: "Add 1 inch" } }],
    { draft: opts.draft },
  );
  return { id, tplId, masterId };
}

describe("the contract the customer reviews", () => {
  it("has the usual template until the office saves its own, and cleans what is saved", () => {
    expect(c.contractTemplate()).toEqual(ct.DEFAULT_TEMPLATE);
    const saved = c.saveContractTemplate({ title: "  ", intro: "Hello\r\nthere", terms: "50% deposit", confirmText: "", show: { deliveryDate: true, notes: "yes", bogus: true } });
    expect(saved.title).toBe("Order Form"); // an empty title falls back
    expect(saved.confirmText).toBe(ct.DEFAULT_TEMPLATE.confirmText);
    expect(saved.intro).toBe("Hello\nthere");
    expect(saved.show).toEqual({ ...ct.DEFAULT_TEMPLATE.show, deliveryDate: true }); // only real yes/no values count
    expect(c.contractTemplate()).toEqual(saved);
  });

  it("shows the switched-on fields that have an answer, under their headings, and never the Karigar due date", () => {
    const { id } = makeOrder();
    const data = c.buildContract(id)!;
    expect(data.customerName).toBe("Sara Khan");
    expect(data.email).toBe("sara@example.com");
    expect(data.eventDate).toBe("10 March 2027");
    expect(data.deliveryDate).toBe("1 March 2027"); // My due date: the date promised to the customer
    expect(data.notes).toBe("Call before delivery");
    expect(data.items[0].rows).toEqual([
      { kind: "field", label: "Design number", value: "NS-1", photoIds: [] },
      { kind: "heading", label: "Measurements" },
      { kind: "field", label: "Chest", value: "40 inch", photoIds: [] },
      { kind: "field", label: "Length", value: "42 inch", note: "Add 1 inch", photoIds: [] },
    ]); // no "Office note" (switched off), no "Extras" heading (nothing under it), no delivery date box
    const all = JSON.stringify(data);
    expect(all).not.toContain("paid cash");
    expect(all).not.toContain("20 February 2027"); // the Karigar due date, in the automatic box
    expect(all).not.toContain("2027-02-20");
    expect(c.buildContract(999999)).toBeNull();
  });

  it("carries the Order Form details the office typed, and the list of every item type with the ordered kind", () => {
    const { id, masterId } = makeOrder();
    expect(c.buildContract(id)!.form).toEqual({}); // nothing typed yet
    o.updateOrder(id, {
      customerName: "Sara Khan", myDueDate: "2027-03-01", karigarDueDate: "2027-02-20", masterId, details: "",
      orderForm: ct.cleanOrderForm({ deliveryRange: "  Dec 1st -   Dec 5th ", deposit: "50%", city: "Houston", state: "", price: "395 + 125", bogus: "x" }),
    });
    const data = c.buildContract(id)!;
    expect(data.form).toEqual({ deliveryRange: "Dec 1st - Dec 5th", deposit: "50%", city: "Houston", price: "395 + 125" });
    expect(data.items[0].kind).toBe("Sherwani");
    expect(data.catalog).toContain("Sherwani");
    expect(new Set(data.catalog).size).toBe(data.catalog!.length); // each item type once

    // a save from a form without these boxes leaves them alone, and the master is not told about a change to them
    const before = o.getOrder(id)!.changedForMasterAt;
    o.updateOrder(id, { customerName: "Sara Khan", myDueDate: "2027-03-01", karigarDueDate: "2027-02-20", masterId, details: "" });
    expect(o.getOrder(id)!.orderForm).toMatchObject({ deposit: "50%" });
    o.updateOrder(id, { customerName: "Sara Khan", myDueDate: "2027-03-01", karigarDueDate: "2027-02-20", masterId, details: "", orderForm: { deposit: "100%" } });
    expect(o.getOrder(id)!.changedForMasterAt).toEqual(before);
    // nothing of it is in what a master is given
    const seen = JSON.stringify(o.masterDashboard(masterId)) + JSON.stringify(o.masterOrder(masterId, id));
    expect(seen).not.toContain("100%");
    expect(seen).not.toContain("orderForm");

    // hidden parts do not count as a change of the contract; shown ones do
    const t0 = c.contractTemplate();
    const hidden = { ...t0, show: { ...t0.show, deposit: false } };
    const a = ct.visibleContract(hidden, c.buildContract(id)!);
    o.updateOrder(id, { customerName: "Sara Khan", myDueDate: "2027-03-01", karigarDueDate: "2027-02-20", masterId, details: "", orderForm: { deposit: "25%" } });
    expect(ct.visibleContract(hidden, c.buildContract(id)!)).toEqual(a);
    expect(ct.visibleContract(t0, c.buildContract(id)!)).not.toEqual(ct.visibleContract(t0, { ...c.buildContract(id)!, form: { deposit: "100%" } }));
  });

  it("keeps only 'off' in the form, and a switch change reaches customers quietly", () => {
    const rows = [
      { key: "a", label: "A", type: "text", required: "optional", unit: "", contract: false },
      { key: "b", label: "B", type: "text", required: "optional", unit: "", contract: true },
      { key: "h", label: "H", type: "heading", required: "optional", unit: "", contract: false },
    ];
    const fields = t.rowsToFields(rows);
    expect(fields.map((f) => f.contract)).toEqual([false, undefined, undefined]);

    const { id, tplId } = makeOrder();
    const before = t.templateForItem(tplId)!;
    const version = before.snapshot.version;
    const seenBefore = o.getOrder(id)!.changedForMasterAt;
    t.saveTemplate(tplId, FIELDS.map((f) => (f.key === "chest" ? { ...f, contract: false } : f)), []);
    expect(t.templateForItem(tplId)!.snapshot.version).toBe(version); // not a new version of the form
    sync.syncActiveItems({ templateId: tplId });
    expect(o.listItems(id)[0].snapshot.fields.find((f) => f.key === "chest")!.contract).toBe(false);
    expect(o.getOrder(id)!.changedForMasterAt).toEqual(seenBefore); // the master is not told
    expect(c.buildContract(id)!.items[0].rows.map((r) => r.label)).toEqual(["Design number", "Measurements", "Length"]);
  });

  it("picks the draft saved last, and without a draft the active customer saved last", () => {
    const sent = makeOrder({ name: "Sent" });
    const draft = makeOrder({ draft: true, name: "Draft" });
    expect(c.latestContractOrderId()).toBe(draft.id);
    o.sendOrder(draft.id);
    const latest = c.latestContractOrderId();
    expect([sent.id, draft.id]).toContain(latest);
  });
});
