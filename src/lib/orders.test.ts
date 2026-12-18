import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import os from "node:os";
import path from "node:path";

process.env.DATABASE_URL = ":memory:";
process.env.UPLOAD_DIR = path.join(os.tmpdir(), `orders-test-${Date.now()}`);

let o: typeof import("./orders");
let m: typeof import("./masters");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  o = await import("./orders");
  m = await import("./masters");
});

const input = (masterId: number, name: string, karigar = "2099-01-01") => ({
  customerName: name,
  myDueDate: "2099-01-01",
  karigarDueDate: karigar,
  masterId,
  details: "",
});

describe("orders", () => {
  it("numbers orders in the order they are added and isolates masters", () => {
    const a = m.createMaster({ name: "A", pin: "1234A" });
    const b = m.createMaster({ name: "B", pin: "9999" });
    const o1 = o.createOrder(input(a, "One"));
    const o2 = o.createOrder(input(a, "Two"));
    const o3 = o.createOrder(input(a, "Three"));
    const ob = o.createOrder(input(b, "Bee"));

    expect(o.getOrder(o1)!.orderNumber).toBeLessThan(o.getOrder(o2)!.orderNumber);

    // master B cannot see or open A's orders
    expect(o.masterDashboard(b).active.map((x) => x.customerName)).toEqual(["Bee"]);
    expect(o.masterOrder(b, o1)).toBeNull();
    expect(o.masterComplete(b, o1)).toEqual({ ok: false, reason: "not-found" });
    expect(o.masterOrder(a, ob)).toBeNull();

    // master data never includes My due date
    const dash = o.masterDashboard(a).active[0];
    expect("myDueDate" in dash).toBe(false);

    // move order 3 to position 1
    o.moveOrder(o3, "up");
    o.moveOrder(o3, "up");
    expect(o.masterDashboard(a).active.map((x) => x.customerName)).toEqual(["Three", "One", "Two"]);
    expect(o.masterDashboard(a).active[0].badge).toBe("New"); // never opened yet
    // moving B's order does not touch A's list
    expect(o.masterDashboard(b).active).toHaveLength(1);
  });

  it("moves an order up or down past an order of another master", () => {
    const a = m.createMaster({ name: "Move A", pin: "1" });
    const b = m.createMaster({ name: "Move B", pin: "2" });
    const first = o.createOrder(input(a, "Mover One"));
    const second = o.createOrder(input(b, "Mover Two")); // a different master, right after the first
    const order = () => o.listAdminOrders({ view: "active" }).map((r) => r.id).filter((id) => id === first || id === second);
    expect(order()).toEqual([first, second]);
    o.moveOrder(second, "up", first); // the arrow passes the order it sits next to
    expect(order()).toEqual([second, first]);
    o.moveOrder(second, "down", first);
    expect(order()).toEqual([first, second]);
  });

  it("lets a master complete any of his orders, in any order", () => {
    const a = m.createMaster({ name: "C", pin: "1" });
    const first = o.createOrder(input(a, "First"));
    const second = o.createOrder(input(a, "Second"));
    expect(o.masterOrder(a, second)!.canComplete).toBe(true);
    expect(o.masterComplete(a, second)).toEqual({ ok: true });
    expect(o.masterComplete(a, first)).toEqual({ ok: true });
  });

  it("can give an order to several masters, who all see it and can work on it", () => {
    const a = m.createMaster({ name: "Two A", pin: "1" });
    const b = m.createMaster({ name: "Two B", pin: "2" });
    const c = m.createMaster({ name: "Not on it", pin: "3" });
    const id = o.createOrder({ ...input(a, "Shared"), masterIds: [a, b] });
    expect(o.masterOrder(a, id)).not.toBeNull();
    expect(o.masterOrder(b, id)).not.toBeNull();
    expect(o.masterOrder(c, id)).toBeNull(); // another master still never sees it
    expect(o.masterDashboard(b).active.map((r) => r.id)).toContain(id);
    expect(o.listAdminOrders({ masterId: b, view: "active" }).map((r) => r.id)).toContain(id);
    expect(o.listAdminOrders({ view: "active" }).find((r) => r.id === id)!.masterName).toBe("Two A, Two B");
    // Admin changes the list: b leaves, c joins
    o.updateOrder(id, { ...input(a, "Shared"), masterIds: [a, c] });
    expect(o.masterOrder(b, id)).toBeNull();
    expect(o.masterOrder(c, id)).not.toBeNull();
    expect(o.masterComplete(c, id)).toEqual({ ok: true });
  });

  it("the Urgent / Coming due / On Time tag follows the deadline, not the place in the list", () => {
    const a = m.createMaster({ name: "Band", pin: "1" });
    const far = o.createOrder(input(a, "Far", "2099-01-01")); // first in the list, but a long way off
    const near = o.createOrder(input(a, "Near", "2000-01-01")); // overdue, second in the list
    const band = (id: number) => o.listAdminOrders({ masterId: a, view: "active" }).find((r) => r.id === id)!.band;
    expect([band(far), band(near)]).toEqual(["blue", "red"]);
    o.moveOrder(near, "up");
    expect([band(far), band(near)]).toEqual(["blue", "red"]); // moving changes nothing
    o.moveOrder(far, "up");
    expect([band(far), band(near)]).toEqual(["blue", "red"]);
    const mine = o.masterDashboard(a).active;
    expect(mine.find((r) => r.id === far)!.band).toBe("blue");
  });

  it("keeps design numbers in capitals, lets orders share one, and links an accessory to the main design", () => {
    const a = m.createMaster({ name: "Design", pin: "1" });
    const main = o.createOrder({ ...input(a, "Main"), designNumber: " ns-206 " });
    expect(o.getOrder(main)!.designNumber).toBe("NS-206"); // kept in capitals, no spaces at the ends

    // several orders may share a design number (client request 17 Nov 2026)
    const other = o.createOrder({ ...input(a, "Other"), designNumber: "ns-206" });
    expect(o.getOrder(other)!.designNumber).toBe("NS-206");
    expect(o.checkDesignNumbers({ designNumber: "NS-206" })).toBeNull();
    const second = o.createOrder({ ...input(a, "Second"), designNumber: "NS-207" });
    expect(() => o.updateOrder(second, { ...input(a, "Second"), designNumber: "NS-206" })).not.toThrow();
    // an order may keep its own number when it is edited
    expect(() => o.updateOrder(second, { ...input(a, "Second", "2099-02-02"), designNumber: "NS-207" })).not.toThrow();
    // the office form no longer has the box: saving without it keeps the number
    o.updateOrder(second, input(a, "Second", "2099-02-03"));
    expect(o.getOrder(second)!.designNumber).toBe("NS-207");

    // older orders without a number can still exist side by side
    expect(() => [o.createOrder(input(a, "Old 1")), o.createOrder(input(a, "Old 2"))]).not.toThrow();
  });

  it("shows Seen / New / Updated badges", () => {
    const a = m.createMaster({ name: "D", pin: "1" });
    const id = o.createOrder(input(a, "Badge"));
    expect(o.masterDashboard(a).active[0].badge).toBe("New");
    o.markSeen(a, id);
    expect(o.masterDashboard(a).active[0].badge).toBeNull();
    expect(o.getOrder(id)!.masterSeenAt).not.toBeNull();
    // changed after the master last looked
    return new Promise<void>((resolve) =>
      setTimeout(() => {
        o.updateOrder(id, input(a, "Badge", "2099-02-02"));
        expect(o.masterDashboard(a).active[0].badge).toBe("Updated");
        resolve();
      }, 5),
    );
  });

  it("shows Moved up after the master has seen the order", () => {
    const a = m.createMaster({ name: "F", pin: "1" });
    o.createOrder(input(a, "X"));
    const y = o.createOrder(input(a, "Y"));
    o.markSeen(a, y);
    return new Promise<void>((resolve) =>
      setTimeout(() => {
        o.moveOrder(y, "up");
        expect(o.masterDashboard(a).active[0]).toMatchObject({ customerName: "Y", badge: "Moved up" });
        resolve();
      }, 5),
    );
  });

  it("cancel -> master sees Cancelled for 15 days, then it disappears; archive hides it", () => {
    const a = m.createMaster({ name: "E", pin: "1" });
    const id = o.createOrder(input(a, "Gone"));
    expect(o.setStatus(id, "cancelled")).toBe(true);
    expect(o.masterDashboard(a).closed[0].status).toBe("cancelled");
    const later = new Date(Date.now() + 16 * 86_400_000);
    expect(o.masterDashboard(a, later).closed).toHaveLength(0);
    expect(o.masterOrder(a, id, later)).toBeNull();
    expect(o.setStatus(id, "archived")).toBe(true);
    expect(o.masterOrder(a, id)).toBeNull();
    expect(o.setStatus(id, "active" as never)).toBe(false); // no way back, no delete
  });

  it("keeps a draft away from the master until it is sent", () => {
    const a = m.createMaster({ name: "DraftMaster", pin: "4321A" });
    const draft = o.createOrder(input(a, "Not ready"), [], { draft: true });
    const sentAtOnce = o.createOrder(input(a, "Ready"));

    // the office sees both; the master only the one that was sent
    expect(o.listAdminOrders({ view: "active", withDrafts: true }).map((x) => x.id)).toContain(draft);
    expect(o.listAdminOrders({ view: "active" }).map((x) => x.id)).not.toContain(draft); // home, live board and the rest leave drafts out
    expect(o.listAdminOrders({ view: "active", masterId: a, withDrafts: true }).map((x) => x.id)).toContain(draft);
    expect(o.masterDashboard(a).active.map((x) => x.customerName)).toEqual(["Ready"]);
    expect(o.masterOrder(a, draft)).toBeNull();
    expect(o.masterOrder(a, sentAtOnce)).not.toBeNull();

    expect(o.sendOrder(draft)).toBe(true);
    expect(o.sendOrder(draft)).toBe(false); // already sent
    expect(o.masterDashboard(a).active.map((x) => x.customerName).sort()).toEqual(["Not ready", "Ready"]);
    expect(o.masterOrder(a, draft)).not.toBeNull();
  });

  it("keeps an optional event date for the office and never gives it to a master", () => {
    const a = m.createMaster({ name: "Event master", pin: "4321" });
    const withEvent = o.createOrder({ ...input(a, "Wedding"), eventDate: "2099-06-01" });
    const without = o.createOrder(input(a, "No event"));
    const blank = o.createOrder({ ...input(a, "Blank event"), eventDate: " " });

    expect(o.getOrder(withEvent)!.eventDate).toBe("2099-06-01");
    expect(o.getOrder(without)!.eventDate).toBeNull();
    expect(o.getOrder(blank)!.eventDate).toBeNull();
    expect(o.listAdminOrders({ view: "active" }).find((x) => x.id === withEvent)!.eventDate).toBe("2099-06-01");

    // the master sees neither the date nor a trace of it
    expect(JSON.stringify(o.masterOrder(a, withEvent))).not.toContain("2099-06-01");
    expect(o.masterOrder(a, withEvent)).not.toHaveProperty("eventDate");
    expect(JSON.stringify(o.masterDashboard(a))).not.toContain("2099-06-01");

    // it can be changed and cleared, and changing it does not mark the order Updated for the master
    const before = o.getOrder(withEvent)!.changedForMasterAt;
    o.updateOrder(withEvent, { ...input(a, "Wedding"), eventDate: "2099-07-01" });
    expect(o.getOrder(withEvent)!.eventDate).toBe("2099-07-01");
    expect(o.getOrder(withEvent)!.changedForMasterAt).toEqual(before);
    o.updateOrder(withEvent, { ...input(a, "Wedding"), eventDate: "" });
    expect(o.getOrder(withEvent)!.eventDate).toBeNull();
  });

  it("reopenOrder makes a completed or cancelled customer active again, the master sees it Updated", async () => {
    const a = m.createMaster({ name: "Reopen", pin: "1" });
    const done = o.createOrder(input(a, "Done by mistake"));
    o.markSeen(a, done);
    expect(o.reopenOrder(done)).toBe(false); // already active
    await new Promise((r) => setTimeout(r, 5));
    expect(o.setStatus(done, "completed")).toBe(true);
    expect(o.reopenOrder(done)).toBe(true);
    expect(o.getOrder(done)).toMatchObject({ status: "active", closedAt: null });
    expect(o.masterDashboard(a).active.find((x) => x.id === done)!.badge).toBe("Updated");

    const cancelled = o.createOrder(input(a, "Cancelled by mistake"));
    o.setStatus(cancelled, "cancelled");
    expect(o.reopenOrder(cancelled)).toBe(true);
    expect(o.getOrder(cancelled)!.status).toBe("active");

    // an archived one must come out of the archive first
    o.setStatus(cancelled, "cancelled");
    o.setStatus(cancelled, "archived");
    expect(o.reopenOrder(cancelled)).toBe(false);
    expect(o.unarchiveOrder(cancelled)).toBe("cancelled");
    expect(o.reopenOrder(cancelled)).toBe(true);
  });

  it("reopenOrder on a customer whose items were all sent: it stays active until completed again", async () => {
    const t = await import("./templates");
    const sh = await import("./shipping");
    const h = await import("./history");
    const a = m.createMaster({ name: "Reopen ship", pin: "1" });
    const main = t.createMainCategory("Reopen group", "#000000");
    t.createSubCategory(main, "Shawl", "#111111");
    const tplId = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
    const snapshot = t.templateForItem(tplId)!.snapshot; // no steps: ready to send at once
    const id = o.createOrder(input(a, "All sent"), [{ templateId: tplId, label: "Shawl", snapshot, values: {} }]);
    h.confirmOrder(a, id);
    const itemId = o.listItems(id)[0].id;
    expect(sh.addToCart(a, itemId)).toBe(true);
    const sid = sh.findDraft(a)!.id;
    expect(sh.submitShipment(a, sid)).toEqual({ ok: true, orderCompleted: true });
    expect(o.getOrder(id)!.status).toBe("completed");

    expect(o.reopenOrder(id)).toBe(true);
    expect(o.getOrder(id)!.status).toBe("active"); // nothing completes it again by itself
    expect(sh.cartCandidates(a).map((c) => c.itemId)).not.toContain(itemId); // still counted as sent
    expect(o.masterComplete(a, id)).toEqual({ ok: true }); // the usual completion checks still work
  });

  /** A small item type with one step, for the delete and move tests. */
  async function oneStepItem(name: string) {
    const t = await import("./templates");
    const main = t.createMainCategory(`${name} group`, "#000000");
    t.createSubCategory(main, name, "#111111");
    const tplId = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
    t.saveTemplate(tplId, [], [{ key: "cut", label: "Cutting", photo: "none" }]);
    return (label: string) => ({ templateId: tplId, label, snapshot: t.templateForItem(tplId)!.snapshot, values: {} });
  }

  it("deleteDraft removes a draft with its items, steps, pictures and files; a sent customer is refused", async () => {
    const { db } = await import("@/db");
    const s = await import("@/db/schema");
    const storage = await import("./storage");
    const { eq } = await import("drizzle-orm");
    const item = await oneStepItem("Delete kurta");
    const a = m.createMaster({ name: "Deleter", pin: "1" });

    const draft = o.createOrder(input(a, "Draft to delete"), [item("Kurta")], { draft: true });
    const itemId = o.listItems(draft)[0].id;
    await storage.save("t/pic.webp", Buffer.from("p"));
    await storage.save("t/pic-thumb.webp", Buffer.from("t"));
    await storage.save("t/order.pdf", Buffer.from("%PDF"));
    db.insert(s.photos).values({ orderId: draft, itemId, type: "reference", fileKey: "t/pic.webp", thumbKey: "t/pic-thumb.webp", bytes: 1, uploadedBy: "admin" }).run();
    db.insert(s.orderFiles).values({ orderId: draft, name: "order.pdf", fileKey: "t/order.pdf", bytes: 4 }).run();
    expect(db.select().from(s.itemStages).where(eq(s.itemStages.itemId, itemId)).all()).toHaveLength(1);

    expect(await o.deleteDraft(draft)).toBe(true);
    expect(o.getOrder(draft)).toBeUndefined();
    expect(o.listItems(draft)).toEqual([]);
    expect(db.select().from(s.itemStages).where(eq(s.itemStages.itemId, itemId)).all()).toEqual([]);
    expect(db.select().from(s.photos).where(eq(s.photos.orderId, draft)).all()).toEqual([]);
    expect(db.select().from(s.orderFiles).where(eq(s.orderFiles.orderId, draft)).all()).toEqual([]);
    expect(db.select().from(s.orderMasters).where(eq(s.orderMasters.orderId, draft)).all()).toEqual([]);
    expect(await storage.get("t/pic.webp")).toBeNull();
    expect(await storage.get("t/pic-thumb.webp")).toBeNull();
    expect(await storage.get("t/order.pdf")).toBeNull();
    expect(await o.deleteDraft(draft)).toBe(false); // already gone

    const sent = o.createOrder(input(a, "Sent, keep it"), [item("Kurta")]);
    expect(await o.deleteDraft(sent)).toBe(false);
    expect(o.getOrder(sent)).toBeDefined();
    expect(o.listItems(sent)).toHaveLength(1);
  });

  it("moveItem swaps an item with its neighbour, only on a live customer, without telling the master", async () => {
    const item = await oneStepItem("Move sherwani");
    const a = m.createMaster({ name: "Mover", pin: "1" });
    const id = o.createOrder(input(a, "Three items"), [item("One"), item("Two"), item("Three")]);
    const labels = () => o.listItems(id).map((i) => i.label);
    const [one, two, three] = o.listItems(id).map((i) => i.id);
    const before = o.getOrder(id)!.changedForMasterAt;

    expect(o.moveItem(id, one, "up")).toBe(false); // already first
    expect(o.moveItem(id, three, "down")).toBe(false); // already last
    expect(o.moveItem(id, three, "up")).toBe(true);
    expect(labels()).toEqual(["One", "Three", "Two"]);
    expect(o.moveItem(id, one, "down")).toBe(true);
    expect(labels()).toEqual(["Three", "One", "Two"]);
    expect(o.moveItem(id, two, "up")).toBe(true);
    expect(labels()).toEqual(["Three", "Two", "One"]);
    expect(o.getOrder(id)!.changedForMasterAt).toEqual(before);

    const other = o.createOrder(input(a, "Other"), [item("Else")]);
    expect(o.moveItem(id, o.listItems(other)[0].id, "up")).toBe(false); // not an item of this customer

    o.setStatus(id, "completed");
    expect(o.moveItem(id, one, "up")).toBe(false);
    expect(labels()).toEqual(["Three", "Two", "One"]);
  });
});

describe("a Front desk draft with no master yet", () => {
  it("has no master, stays out of every master's lists, and cannot be sent until one is chosen", async () => {
    const { assignedMasterIds, hasMaster } = await import("./assign");
    const a = m.createMaster({ name: "Desk A", pin: "4321" });
    const id = o.createOrder({ ...input(0, "Walk in"), masterIds: [] }, [], { draft: true });
    expect(assignedMasterIds(id)).toEqual([]);
    expect(hasMaster(id)).toBe(false);
    expect(o.listAdminOrders({ view: "active", withDrafts: true }).find((x) => x.id === id)?.masterName).toBe("No master yet");
    expect(o.listAdminOrders({ view: "active", withDrafts: true, masterId: a }).some((x) => x.id === id)).toBe(false);
    expect(o.sendOrder(id)).toBe(false);
    // the office chooses a master on the customer's page, then it can be sent
    o.updateOrder(id, { ...input(a, "Walk in"), masterIds: [a] });
    expect(assignedMasterIds(id)).toEqual([a]);
    expect(o.sendOrder(id)).toBe(true);
    expect(o.masterDashboard(a).active.some((x) => x.id === id)).toBe(true);
  });
});
