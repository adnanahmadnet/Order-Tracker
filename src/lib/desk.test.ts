import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let d: typeof import("./desk");
let o: typeof import("./orders");
let m: typeof import("./masters");
let a: typeof import("./assign");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  d = await import("./desk");
  o = await import("./orders");
  m = await import("./masters");
  a = await import("./assign");
});

const good = { firstName: " Sara ", lastName: "Khan", email: "Sara@Example.com", phone: "+1 (713) 555-0123", consent: "on" };

describe("front desk sign-in", () => {
  it("tidies what was typed and needs a name and a US phone number (the POS knows a customer by it)", () => {
    const ok = d.cleanDesk(good);
    expect(ok).toEqual({ value: { firstName: "Sara", lastName: "Khan", email: "sara@example.com", phone: "+17135550123", consent: true } });
    expect(d.cleanDesk({ ...good, lastName: "" })).toHaveProperty("error");
    expect(d.cleanDesk({ ...good, phone: "" })).toHaveProperty("error"); // an email alone is not enough any more
    expect(d.cleanDesk({ ...good, email: "not-an-email" })).toHaveProperty("error");
    expect(d.cleanDesk({ ...good, phone: "12" })).toHaveProperty("error");
    expect(d.cleanDesk({ ...good, phone: "call me" })).toHaveProperty("error");
    expect(d.cleanDesk({ ...good, email: "" })).toHaveProperty("value"); // the email may stay empty
    expect(d.usPhone("713-555-0123")).toBe("+17135550123");
    expect(d.usPhone("17135550123")).toBe("+17135550123");
    expect(d.usPhone("555-0123")).toBeNull();
    expect(d.usPhone("+44 20 7946 0958")).toBeNull();
  });

  it("lets the office correct a sign-in, with the same checks, and never changes the permission", () => {
    const id = d.addDeskCustomer({ firstName: "Sra", lastName: "Khan", email: "", phone: "+17135550111", consent: false });
    expect(d.updateDeskCustomer(id, { firstName: "Sara", lastName: "Khan", email: "S@Example.com", phone: "713 555 0122" })).toBe("saved");
    expect(d.getDeskCustomer(id)).toMatchObject({ firstName: "Sara", email: "s@example.com", phone: "+17135550122", consent: false });
    expect(d.updateDeskCustomer(id, { firstName: "Sara", lastName: "Khan", email: "", phone: "12" })).toHaveProperty("error");
    expect(d.getDeskCustomer(id)?.phone).toBe("+17135550122");
    expect(d.updateDeskCustomer(99999, { firstName: "A", lastName: "B", phone: "7135550122" })).toBe("not-found");
  });

  it("saves a 'no' to the permission too, with the sentence that was shown", () => {
    const res = d.cleanDesk({ ...good, consent: undefined });
    if (!("value" in res)) throw new Error("should be valid");
    expect(res.value.consent).toBe(false);
    const id = d.addDeskCustomer(res.value);
    const saved = d.getDeskCustomer(id)!;
    expect(saved.consent).toBe(false);
    expect(saved.consentText).toBe(d.CONSENT_TEXT);
  });

  it("keeps one secret address until the office asks for a new one", () => {
    const first = d.deskToken();
    expect(d.deskToken()).toBe(first);
    expect(d.isDeskToken(first)).toBe(true);
    expect(d.isDeskToken("")).toBe(false);
    const next = d.newDeskLink();
    expect(next).not.toBe(first);
    expect(d.isDeskToken(first)).toBe(false);
    expect(d.isDeskToken(next)).toBe(true);
  });

  it("links a customer started from a sign-in, keeps the link on later saves, and hides it from the master", () => {
    const res = d.cleanDesk(good);
    if (!("value" in res)) throw new Error("should be valid");
    const deskId = d.addDeskCustomer(res.value);
    const masterId = m.createMaster({ name: "Naeem", pin: "1234" });
    const input = { customerName: "Sara Khan", myDueDate: "2027-03-01", karigarDueDate: "2027-02-20", masterId, details: "" };
    const orderId = o.createOrder({ ...input, deskCustomerId: deskId });
    expect(o.getOrder(orderId)!.deskCustomerId).toBe(deskId);

    o.updateOrder(orderId, { ...input, details: "changed" }); // the saved customer's form does not send the link again
    expect(o.getOrder(orderId)!.deskCustomerId).toBe(deskId);

    const row = d.listDeskCustomers().find((r) => r.id === deskId)!;
    expect(row.orders.map((x) => x.id)).toEqual([orderId]);
    expect(d.deleteDeskCustomer(deskId)).toBe("in-use");
    // once a customer is started, the sign-in is no longer waiting for the office
    expect(d.waitingDeskCustomers().some((r) => r.id === deskId)).toBe(false);
    const other = d.cleanDesk({ ...good, firstName: "Waiting", phone: "8325550111" });
    if (!("value" in other)) throw new Error("should be valid");
    const waitingId = d.addDeskCustomer(other.value);
    expect(d.waitingDeskCustomers().map((r) => r.id)).toContain(waitingId);

    // nothing of the sign-in is in what a master is given
    const seen = JSON.stringify(o.masterDashboard(masterId)) + JSON.stringify(o.masterOrder(masterId, orderId));
    expect(a.isAssigned(masterId, orderId)).toBe(true);
    expect(seen).not.toContain("deskCustomerId");
    expect(seen).not.toContain("sara@example.com");
  });

  it("deletes a sign-in nobody used", () => {
    const res = d.cleanDesk({ ...good, firstName: "Mistake" });
    if (!("value" in res)) throw new Error("should be valid");
    const id = d.addDeskCustomer(res.value);
    expect(d.deleteDeskCustomer(id)).toBe("deleted");
    expect(d.getDeskCustomer(id)).toBeUndefined();
  });
});
