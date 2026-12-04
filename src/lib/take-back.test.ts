import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let t: typeof import("./templates");
let o: typeof import("./orders");
let m: typeof import("./masters");
let s: typeof import("./stages");
let sh: typeof import("./shipping");
let h: typeof import("./history");
let ur: typeof import("./urdu");
let bn: typeof import("./bengali");
let hi: typeof import("./hindi");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  t = await import("./templates");
  o = await import("./orders");
  m = await import("./masters");
  s = await import("./stages");
  sh = await import("./shipping");
  h = await import("./history");
  ur = await import("./urdu");
  bn = await import("./bengali");
  hi = await import("./hindi");
});

/** An order with one Kurta with two steps, both finished, sent in one shipment, so the order is completed. */
function sentOrder() {
  const main = t.createMainCategory("T" + Math.random(), "#000000");
  t.createSubCategory(main, "Kurta", "#111111");
  const tplId = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
  t.saveTemplate(tplId, t.rowsToFields([]), t.rowsToStages([{ key: "", label: "Making", photo: "none" }, { key: "", label: "Final check", photo: "none" }]));
  const snapshot = t.templateForItem(tplId)!.snapshot;
  const master = m.createMaster({ name: "Tb" + Math.random(), pin: "1" });
  const orderId = o.createOrder(
    { customerName: "Take Back Customer", myDueDate: "2000-01-01", karigarDueDate: "2000-01-01", masterId: master, details: "" },
    [{ templateId: tplId, label: "Kurta", snapshot, values: {} }],
  );
  h.confirmOrder(master, orderId);
  const [item] = o.listItems(orderId).map((i) => i.id);
  for (const k of ["making", "final_check"]) s.completeStage({ by: "master", masterId: master }, item, k);
  expect(send(master, item)).toEqual({ ok: true, orderCompleted: true });
  expect(o.getOrder(orderId)!.status).toBe("completed");
  return { master, orderId, item };
}
const send = (master: number, item: number) => {
  expect(sh.addToCart(master, item)).toBe(true);
  return sh.submitShipment(master, sh.findDraft(master)!.id);
};

describe("taking an item back from a sent shipment", () => {
  it("puts the item back in the master's cart with its steps still done, and it can be sent again", () => {
    const { master, orderId, item } = sentOrder();
    const position = o.getOrder(orderId)!.priorityPosition;

    expect(sh.takeBackItem(orderId, item)).toBe("ok");
    const order = o.getOrder(orderId)!;
    expect(order.status).toBe("active");
    expect(order.closedAt).toBeNull();
    expect(order.changedForMasterAt).not.toBeNull(); // the master sees Updated
    expect(order.priorityPosition).toBe(position); // not moved in the list
    expect(s.itemStageViews(item).map((x) => x.status)).toEqual(["done", "done"]);
    expect(o.listItems(orderId)[0].remadeAt).toBeNull(); // not a remake
    expect(sh.shippableItems(orderId)[0].shippedIn).toBeNull();
    expect(sh.cartCandidates(master).map((x) => x.itemId)).toEqual([item]);

    // the old shipment stays in the record, its line marked as returned
    const old = sh.orderShipments(orderId, "submitted");
    expect(old).toHaveLength(1);
    expect(old[0].items[0]).toMatchObject({ itemId: item, returned: true });

    // the history says it in plain words, in every language
    const line = h.orderHistory(orderId)[0];
    expect(line).toMatchObject({ kind: "reopened", by: "admin", stageKey: null });
    expect(h.describeEvent(line)).toBe("The office took Kurta back from the shipment");
    expect(ur.urduFor("The office took Kurta back from the shipment")).toContain("واپس لے لیا");
    expect(bn.bengaliFor("The office took Kurta back from the shipment")).toContain("ফেরত নিয়েছে");
    expect(hi.hindiFor("The office took Kurta back from the shipment")).toContain("वापस लिया");

    // a second take back finds nothing sent
    expect(sh.takeBackItem(orderId, item)).toBe("not-sent");

    // sent again, the order completes again
    expect(send(master, item)).toEqual({ ok: true, orderCompleted: true });
    expect(o.getOrder(orderId)!.status).toBe("completed");
    expect(sh.orderShipments(orderId, "submitted")).toHaveLength(2);
  });

  it("refuses a cancelled or archived order and an item of another order", () => {
    const a = sentOrder();
    const b = sentOrder();
    expect(sh.takeBackItem(a.orderId, b.item)).toBe("not-found");
    // a completed order cannot be cancelled directly: open it again, then cancel it
    expect(o.reopenOrder(a.orderId)).toBe(true);
    expect(o.setStatus(a.orderId, "cancelled")).toBe(true);
    expect(sh.takeBackItem(a.orderId, a.item)).toBe("closed");
    expect(o.getOrder(a.orderId)!.status).toBe("cancelled");
    expect(sh.shippableItems(a.orderId)[0].shippedIn).not.toBeNull(); // nothing changed
    expect(o.setStatus(b.orderId, "archived")).toBe(true);
    expect(sh.takeBackItem(b.orderId, b.item)).toBe("closed");
  });
});
