import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let r: typeof import("./receiving");
let rc: typeof import("./receivers");
let a: typeof import("./arrived");
let t: typeof import("./templates");
let o: typeof import("./orders");
let m: typeof import("./masters");
let h: typeof import("./history");
let sh: typeof import("./shipping");
let sf: typeof import("./slip-fields");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  r = await import("./receiving");
  rc = await import("./receivers");
  a = await import("./arrived");
  t = await import("./templates");
  o = await import("./orders");
  m = await import("./masters");
  h = await import("./history");
  sh = await import("./shipping");
  sf = await import("./slip-fields");
});

const base = { customerName: "Sara Khan", myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", details: "" };

/** An order of two Sherwanis; the form has Sleeves and Chest (checked on arrival) and Colour (not checked). */
function setup() {
  const main = t.createMainCategory(`R${Math.random()}`, "#000000");
  t.createSubCategory(main, "Sherwani", "#111111");
  const templateId = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
  const plain = t.templateForItem(templateId)!.snapshot;
  const snapshot = {
    ...plain,
    fields: [
      { key: "sleeves", label: "Sleeves", type: "number", required: false, check: true, unit: "inch" },
      { key: "chest", label: "Chest", type: "text", required: false, check: true },
      { key: "waist", label: "Waist", type: "text", required: false, check: true },
      { key: "colour", label: "Colour", type: "text", required: false },
      { key: "style", label: "Style", type: "select", required: false, check: true, options: ["Option 1", "Option 2"] },
      { key: "lined", label: "Lined", type: "yesno", required: false, check: true },
      { key: "pic", label: "Picture", type: "picture", required: false, check: true },
    ],
  } as typeof plain;
  const masterId = m.createMaster({ name: `M${Math.random()}`, pin: "1" });
  const id = o.createOrder(
    { ...base, masterId },
    [0, 1].map((i) => ({ templateId, label: `Sherwani ${i + 1}`, snapshot, values: { sleeves: "24", chest: "40 ", colour: "Red", style: "Option 2", lined: "yes" } })),
  );
  h.confirmOrder(masterId, id);
  const items = o.listItems(id).map((i) => i.id);
  return { id, masterId, items };
}
function send(masterId: number, orderId: number, ids: number[]) {
  const sid = sh.startShipment(masterId, orderId)!;
  sh.saveShipmentItems(masterId, sid, ids, ids);
  expect(sh.submitShipment(masterId, sid).ok).toBe(true);
}

describe("comparing what arrived with what was ordered", () => {
  it("compares numbers as numbers and words without capitals or spaces", () => {
    expect(r.sameAnswer("24", "24.0")).toBe(true);
    expect(r.sameAnswer("17 1/2", "17.5")).toBe(true);
    expect(r.sameAnswer("24", "25")).toBe(false);
    expect(r.sameAnswer(" Peak  Cut", "peak cut")).toBe(true);
    expect(r.sameAnswer("24 ready", "24")).toBe(false);
  });

  it("only boxes switched on, with an answer, can be checked; pictures and the automatic boxes never", () => {
    expect(sf.checkEligible("picture")).toBe(false);
    expect(sf.checkEligible("deliverydate")).toBe(false);
    expect(sf.checkEligible("text")).toBe(true);
    expect(sf.onCheck({ type: "text" })).toBe(false);
    expect(sf.onCheck({ type: "text", check: true })).toBe(true);
    expect(sf.withoutSlip([{ check: true, key: "a" }])).toEqual([{ key: "a" }]); // a change of the switch is quiet for masters
  });
});

describe("the receiving employee's list", () => {
  it("shows only customers with a sent item; the rest of the order says it is not here yet", () => {
    const { id, masterId, items } = setup();
    expect(r.receivingOrders("waiting").some((x) => x.id === id)).toBe(false); // nothing sent: not on the list
    send(masterId, id, [items[0]]);
    const v = r.receivingOrders("waiting").find((x) => x.id === id)!;
    expect(v.toReceive).toBe(1);
    expect(v.items.map((i) => i.state)).toEqual(["waiting", "ready"]); // the other one was not sent (this test form has no steps, so it counts as finished; with steps it would say in production)
    expect(v.items[1].checks).toEqual([]); // nothing to check on an item that did not come
    expect(r.receiveItem(items[1], true)).toBe(true);
    expect(a.arrivals(id).map((x) => x.id)).toEqual([items[0]]); // but it cannot be ticked: it was not sent
    expect(r.receivingOrders("waiting").find((x) => x.id === id)!.items[1].state).toBe("ready");
  });

  it("ticking one item does not accept the whole order; the customer moves to Received when every sent item is in", () => {
    const { id, masterId, items } = setup();
    send(masterId, id, items);
    expect(r.receiveItem(items[0], true)).toBe(true);
    const v = r.receivingOrders("waiting").find((x) => x.id === id)!;
    expect(v.items.map((i) => i.state)).toEqual(["received", "waiting"]);
    expect(r.receivingOrders("done").some((x) => x.id === id)).toBe(false);
    r.receiveItem(items[1], true);
    expect(r.receivingOrders("waiting").some((x) => x.id === id)).toBe(false);
    expect(r.receivingOrders("done").some((x) => x.id === id)).toBe(true);
  });

  it("cannot take the tick back once the office told the customer", () => {
    const { id, masterId, items } = setup();
    send(masterId, id, items);
    r.receiveItem(items[0], true);
    a.setTold(id, [items[0]], true);
    expect(r.receiveItem(items[0], false)).toBe(false);
    expect(a.arrivals(id)[0].arrivedAt).toBeTruthy();
    a.setTold(id, [items[0]], false);
    expect(r.receiveItem(items[0], false)).toBe(true);
  });

  it("finds a customer by name or order number", () => {
    const { id, masterId, items } = setup();
    send(masterId, id, items);
    expect(r.receivingOrders("waiting", "sara khan").some((x) => x.id === id)).toBe(true);
    expect(r.receivingOrders("waiting", "nobody-here").length).toBe(0);
  });
});

describe("checking the boxes", () => {
  it("lists only checked boxes that have an answer, saves what he found and flags a difference", () => {
    const { id, masterId, items } = setup();
    send(masterId, id, items);
    const rows = () => r.receivingOrders("waiting").find((x) => x.id === id)!.items[0].checks;
    expect(rows().map((c) => c.label)).toEqual(["Sleeves", "Chest", "Style", "Lined"]); // Waist is empty, Colour is not switched on, a picture never
    expect(rows()[0]).toMatchObject({ ordered: "24 inch", received: null, status: "open" });
    expect(rows().map((c) => c.choices)).toEqual([[], [], ["Option 1", "Option 2"], ["yes", "no"]]); // a list to pick from for a dropdown and yes/no
    r.saveReceived(items[0], null, { style: "Option 1", lined: "yes" });
    expect(rows().map((c) => c.status)).toEqual(["open", "open", "issue", "ok"]);
    r.saveReceived(items[0], null, { style: "", lined: "" });

    expect(r.saveReceived(items[0], null, { sleeves: "25", chest: "40", colour: "Blue", waist: "30" })).toBe(true);
    expect(rows().slice(0, 2)).toMatchObject([{ received: "25", status: "issue" }, { received: "40", status: "ok" }]); // "40 " typed with a space still matches
    const found = r.issues().filter((x) => x.orderId === id);
    expect(found).toMatchObject([{ item: "Sherwani 1", label: "Sleeves", ordered: "24 inch", received: "25" }]);
    expect(r.issueCount()).toBeGreaterThanOrEqual(1);
    expect(r.receivingOrders("waiting").find((x) => x.id === id)!.items[0].issues).toBe(1);

    r.resolveIssue(found[0].checkId, true);
    expect(r.issues().filter((x) => x.orderId === id)).toEqual([]);
    expect(r.issues(false).filter((x) => x.orderId === id)).toMatchObject([{ resolved: true }]);

    r.saveReceived(items[0], null, { sleeves: "26" }); // a new count opens it again
    expect(r.issues().filter((x) => x.orderId === id)).toMatchObject([{ received: "26" }]);
    r.saveReceived(items[0], null, { sleeves: "24" }); // right after all
    expect(r.issues().filter((x) => x.orderId === id)).toEqual([]);
    r.saveReceived(items[0], null, { sleeves: "" }); // taken away
    expect(rows()[0]).toMatchObject({ received: null, status: "open" });
  });

  it("an issue raised in words is a problem even when the number matches, and goes when it is taken back", () => {
    const { id, masterId, items } = setup();
    send(masterId, id, items);
    const rows = () => r.receivingOrders("waiting").find((x) => x.id === id)!.items[0].checks;
    r.saveReceived(items[0], null, {}, { sleeves: "Left sleeve is shorter" }); // only words, no count
    expect(rows()[0]).toMatchObject({ received: null, note: "Left sleeve is shorter", status: "issue" });
    expect(r.issues().filter((x) => x.orderId === id)).toMatchObject([{ label: "Sleeves", received: "", note: "Left sleeve is shorter" }]);
    r.saveReceived(items[0], null, { sleeves: "24" }); // the count matches, the note stays: still a problem
    expect(rows()[0]).toMatchObject({ received: "24", status: "issue" });
    const found = r.issues().filter((x) => x.orderId === id);
    r.resolveIssue(found[0].checkId, true);
    r.saveReceived(items[0], null, {}, { sleeves: "Left sleeve is shorter, button missing" }); // new words open it again
    expect(r.issues().filter((x) => x.orderId === id)).toHaveLength(1);
    r.saveReceived(items[0], null, { sleeves: "24" }, { sleeves: "" }); // issue cancelled
    expect(rows()[0]).toMatchObject({ status: "ok", note: "" });
    expect(r.issues().filter((x) => x.orderId === id)).toEqual([]);
    expect(r.rowState("24", "", "  ")).toBe("open");
  });

  it("keeps a tick as right, also after the office corrects what was ordered, and an issue wins over it", async () => {
    const { GOOD, rowState } = await import("./receiving-compare");
    expect(rowState("24", GOOD, "")).toBe("ok");
    expect(rowState("25", GOOD, "")).toBe("ok"); // the office changed the order afterwards: still ticked, no false difference
    expect(rowState("24", GOOD, "too long")).toBe("issue");
    expect(rowState("24", "", "")).toBe("open");
  });

  it("cannot be saved for an item that was not sent", () => {
    const { id, masterId, items } = setup();
    send(masterId, id, [items[0]]);
    expect(r.saveReceived(items[1], null, { sleeves: "25" })).toBe(false);
  });
});

describe("an item that was not in the box", () => {
  it("is reported to the office, stays expected, and goes when it turns up or is taken back from the shipment", () => {
    const { id, masterId, items } = setup();
    send(masterId, id, [items[0]]);
    expect(r.markMissing(items[1], null, true)).toBe(false); // not sent: nothing to report
    expect(r.markMissing(items[0], null, true, "Only the pants came")).toBe(true);
    const item = () => r.receivingOrders("waiting").find((x) => x.id === id)?.items[0];
    expect(item()).toMatchObject({ state: "missing", issues: 1, missing: { note: "Only the pants came", resolved: false } });
    expect(r.receivingOrders("waiting").find((x) => x.id === id)!.toReceive).toBe(1); // still on To receive
    expect(r.issues().filter((x) => x.orderId === id)).toMatchObject([{ missing: true, label: "Not in the box", note: "Only the pants came" }]);
    r.saveReceived(items[0], null, {}, { [r.MISSING_KEY]: "" }); // a form save can never touch the report
    expect(item()!.state).toBe("missing");

    r.resolveIssue(r.issues().find((x) => x.orderId === id)!.checkId, true); // the office has seen it
    expect(item()).toMatchObject({ state: "missing", issues: 0, missing: { resolved: true } });
    expect(r.markMissing(items[0], null, false)).toBe(true); // he takes the report back
    expect(item()).toMatchObject({ state: "waiting", missing: null });

    r.markMissing(items[0], null, true);
    r.receiveItem(items[0], true); // found after all
    expect(r.receivingOrders("done").find((x) => x.id === id)!.items[0]).toMatchObject({ state: "received", missing: null });
    expect(r.issues().filter((x) => x.orderId === id)).toEqual([]);
    expect(r.markMissing(items[0], null, true)).toBe(false); // received: it cannot be missing

    r.receiveItem(items[0], false);
    r.markMissing(items[0], null, true);
    expect(sh.takeBackItem(id, items[0])).toBe("ok"); // the office takes it back from the shipment: the report goes with it
    expect(r.issues(false).filter((x) => x.orderId === id)).toEqual([]);
  });
});

describe("receiving employees", () => {
  it("get their own link and PIN, which the office can change", async () => {
    expect(rc.createReceiver({ name: " ", pin: "1" })).toBe("no-name");
    expect(rc.createReceiver({ name: "Bilal", pin: " " })).toBe("no-pin");
    expect(rc.createReceiver({ name: "Bilal", pin: "1234A" })).toBe("saved");
    const x = rc.listReceivers().find((e) => e.name === "Bilal")!;
    expect(rc.getReceiverByToken(x.token)?.id).toBe(x.id);
    const { verifyPin } = await import("./pin");
    expect(verifyPin("1234a", x.pinHash)).toBe(true);
    rc.reissueReceiverLink(x.id);
    expect(rc.getReceiverByToken(x.token)).toBeUndefined();
  });
});
