import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let a: typeof import("./arrived");
let t: typeof import("./templates");
let o: typeof import("./orders");
let m: typeof import("./masters");
let d: typeof import("./desk");
let h: typeof import("./history");
let sh: typeof import("./shipping");
let remake: typeof import("./remake");
let contract: typeof import("./contract");
let print: typeof import("./print");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  a = await import("./arrived");
  t = await import("./templates");
  o = await import("./orders");
  m = await import("./masters");
  d = await import("./desk");
  h = await import("./history");
  sh = await import("./shipping");
  remake = await import("./remake");
  contract = await import("./contract");
  print = await import("./print");
});

const base = { customerName: "Sara Khan", myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", details: "" };

function setup(n: number, extra: { deskCustomerId?: number } = {}) {
  const main = t.createMainCategory(`A${Math.random()}`, "#000000");
  t.createSubCategory(main, "Sherwani", "#111111");
  const templateId = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
  const snapshot = t.templateForItem(templateId)!.snapshot;
  const masterId = m.createMaster({ name: `M${Math.random()}`, pin: "1" });
  const id = o.createOrder({ ...base, masterId, ...extra }, Array.from({ length: n }, (_, i) => ({ templateId, label: `Sherwani ${i + 1}`, snapshot, values: {} })));
  h.confirmOrder(masterId, id);
  return { id, masterId, items: o.listItems(id).map((i) => i.id) };
}
function send(masterId: number, orderId: number, ids: number[]) {
  const sid = sh.startShipment(masterId, orderId)!;
  sh.saveShipmentItems(masterId, sid, ids, ids);
  expect(sh.submitShipment(masterId, sid).ok).toBe(true);
}

describe("items that arrived at the shop", () => {
  it("offers only sent items, and remembers what arrived and what the customer was told", () => {
    const { id, masterId, items } = setup(2);
    expect(a.arrivals(id)).toEqual([]); // nothing sent yet
    a.setArrived(id, items[0], true); // so nothing can be ticked either
    send(masterId, id, [items[0]]);
    expect(a.arrivals(id)).toMatchObject([{ id: items[0], kind: "Sherwani", arrivedAt: null, toldAt: null }]);

    a.setTold(id, [items[0]], true); // not arrived: the customer cannot have been told
    expect(a.arrivals(id)[0].toldAt).toBeNull();
    expect(a.toldState([items[0]])).toBeNull();
    a.setArrived(id, items[0], true);
    expect(a.arrivals(id)[0].arrivedAt).toBeTruthy();
    expect(a.toldState([items[0]])).toBe("waiting");
    a.setTold(id, [items[0]], true);
    expect(a.arrivals(id)[0].toldAt).toBeTruthy();
    expect(a.toldState([items[0]])).toBe(a.arrivals(id)[0].toldAt);
    expect(a.toldState(items)).toBe(`${a.arrivals(id)[0].toldAt} (1 of 2 items)`); // the other one has not arrived

    a.setTold(id, [items[0]], false); // "I did not send it"
    expect(a.toldState([items[0]])).toBe("waiting");
    a.setTold(id, [items[0]], true);
    a.setArrived(id, items[0], false); // ticked by mistake: both are forgotten
    expect(a.arrivals(id)[0]).toMatchObject({ arrivedAt: null, toldAt: null });
  });

  it("starts again when an item is taken back or remade", () => {
    const { id, masterId, items } = setup(2);
    send(masterId, id, items);
    for (const i of items) a.setArrived(id, i, true);
    a.setTold(id, items, true);
    expect(sh.takeBackItem(id, items[0])).toBe("ok");
    expect(remake.remakeItems(id, [items[1]], "too short").ok).toBe(true);
    expect(a.arrivals(id)).toEqual([]);
    send(masterId, id, items);
    expect(a.arrivals(id).map((x) => [x.arrivedAt, x.toldAt])).toEqual([[null, null], [null, null]]);
  });
});

describe("the customer's phone number", () => {
  it("takes a US number, or any other with its country code", () => {
    expect(d.officePhone("(713) 555-0123")).toBe("+17135550123");
    expect(d.officePhone("+1 713 555 0123")).toBe("+17135550123");
    expect(d.officePhone("+92 300 1234567")).toBe("+923001234567");
    expect(d.officePhone("  ")).toBe("");
    for (const bad of ["0300-1234567", "12345", "+1 713", "+92 abc 1234567", "call me"]) expect(d.officePhone(bad)).toBeNull();
  });

  it("is the one the office typed, else the front desk's; on the contract, never with a master", () => {
    const desk = d.addDeskCustomer({ firstName: "Sara", lastName: "Khan", email: "", phone: "+17135550100", consent: true });
    const { id, masterId } = setup(1, { deskCustomerId: desk });
    expect(a.customerPhone(o.getOrder(id)!)).toBe("+17135550100");
    const updatedAt = o.getOrder(id)!.changedForMasterAt;
    o.updateOrder(id, { ...base, masterId, customerPhone: "+17135550199" });
    expect(a.customerPhone(o.getOrder(id)!)).toBe("+17135550199");
    expect(contract.buildContract(id)!.phone).toBe("+17135550199");
    o.updateOrder(id, { ...base, masterId }); // a save without the box leaves it
    expect(a.customerPhone(o.getOrder(id)!)).toBe("+17135550199");
    expect(o.getOrder(id)!.changedForMasterAt).toEqual(updatedAt); // the master is not told
    const seen = JSON.stringify([o.masterDashboard(masterId), o.masterOrder(masterId, id), print.buildPrintData(id, masterId)]);
    expect(seen).not.toContain("7135550199");
    expect(seen).not.toContain("7135550100");
    o.updateOrder(id, { ...base, masterId, customerPhone: null });
    expect(a.customerPhone(o.getOrder(id)!)).toBe("+17135550100");
  });
});
