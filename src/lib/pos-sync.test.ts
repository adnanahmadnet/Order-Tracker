import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let d: typeof import("./desk");
let o: typeof import("./orders");
let m: typeof import("./masters");
let p: typeof import("./pos-sync");
let sp: typeof import("./salesplay");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  d = await import("./desk");
  o = await import("./orders");
  m = await import("./masters");
  p = await import("./pos-sync");
  sp = await import("./salesplay");
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.SALESPLAY_TOKEN;
});

type Call = { method: string; url: string; headers: Record<string, string>; body: Record<string, string> | null };

/** A pretend POS: it holds customers, answers the list in pages of two, and takes creates and updates. No network. */
function fakePos(customers: Record<string, unknown>[], opts: { status?: number; fail?: boolean } = {}) {
  const calls: Call[] = [];
  let nextId = 100;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const call: Call = { method: init.method ?? "GET", url, headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(String(init.body)) : null };
    calls.push(call);
    if (opts.fail) throw new Error("network down");
    if (opts.status) return new Response(JSON.stringify({ errors: { code: "UNAUTHORIZED", details: "Access token is not valid." } }), { status: opts.status });
    if (call.method === "GET") {
      const from = Number(new URL(url).searchParams.get("cursor") ?? 0);
      const page = customers.slice(from, from + 2);
      return new Response(JSON.stringify({ customers: page, ...(from + 2 < customers.length ? { cursor: String(from + 2) } : {}) }));
    }
    const b = call.body!;
    const existing = customers.find((c) => c.id === b.id);
    if (existing) Object.assign(existing, { ...b, name: `${b.first_name} ${b.last_name ?? ""}`.trim(), phone_number: b.phone });
    else customers.push({ ...b, id: String(nextId++), name: `${b.first_name} ${b.last_name ?? ""}`.trim(), phone_number: b.phone, total_points: "0" });
    return new Response(JSON.stringify({ success: { code: "OK", details: "saved" } }));
  });
  return calls;
}

function signIn(over: Record<string, unknown> = {}) {
  const res = d.cleanDesk({ firstName: "Sara", lastName: "Khan", email: "sara@example.com", phone: "(713) 555-0123", consent: true, ...over });
  if (!("value" in res)) throw new Error("should be valid");
  return d.addDeskCustomer(res.value);
}

describe("sending a front desk sign-in to the POS", () => {
  it("does nothing at all without a key", async () => {
    const calls = fakePos([]);
    const id = signIn();
    expect(sp.posConnected()).toBe(false);
    expect(await p.syncDeskCustomer(id)).toBe("off");
    p.syncDeskCustomerSoon(id);
    expect(calls).toHaveLength(0);
    expect(d.getDeskCustomer(id)).toMatchObject({ posId: null, posSyncedAt: null, posError: null });
  });

  it("creates a customer the POS does not have, with the key in the header and only the Customers address", async () => {
    process.env.SALESPLAY_TOKEN = "test-key";
    const pos = [{ id: "1", name: "Someone Else", phone_number: "+18325550000" }];
    const calls = fakePos(pos);
    const id = signIn();
    expect(await p.syncDeskCustomer(id)).toBe("sent");

    const post = calls.find((c) => c.method === "POST")!;
    expect(post.body).toMatchObject({ first_name: "Sara", last_name: "Khan", phone: "+17135550123", email: "sara@example.com", country_code: "US" });
    expect(post.body).not.toHaveProperty("id"); // a create
    expect(post.body!.description).toMatch(/^Permission to contact: Yes \(\d+ \w+ \d{4}\)$/);
    expect(post.headers.Authorization).toBe("Bearer test-key");
    expect(post.headers["User-Agent"]).toBeTruthy();
    expect(calls.every((c) => new URL(c.url).pathname.endsWith("/customers"))).toBe(true); // nothing but customers
    expect(calls.every((c) => c.method === "GET" || c.method === "POST")).toBe(true); // never a delete

    const saved = d.getDeskCustomer(id)!;
    expect(saved.posId).toBe("100"); // found again after creating
    expect(saved.posError).toBeNull();
    expect(saved.posSyncedAt).toBeInstanceOf(Date);
  });

  it("updates the customer with the same last ten digits, found on a later page, and keeps what the POS has", async () => {
    process.env.SALESPLAY_TOKEN = "test-key";
    const pos = [
      { id: "1", name: "A", phone_number: "+18325550001" },
      { id: "2", name: "B", phone: "8325550002" },
      { id: "3", name: "C", phone_number: "" },
      // joined at the counter without a name; the store's device wrote its own notes; has credit and an address
      { id: "9", name: "Circle Member", phone: "713-555-0123", email: "", description: "Joined at the counter\nPermission to contact: No (1 Jan 2026)", total_points: "25", address: "1 Old Road", city: "Houston", region: "TX", postal_code: "77001", customer_code: "C9", country_code: "US" },
    ];
    const calls = fakePos(pos);
    const id = signIn();
    expect(await p.syncDeskCustomer(id)).toBe("sent");

    expect(calls.filter((c) => c.method === "GET").length).toBe(2); // two pages, then found
    const post = calls.find((c) => c.method === "POST")!;
    expect(post.body).toMatchObject({ id: "9", first_name: "Sara", last_name: "Khan", phone: "+17135550123", address: "1 Old Road", city: "Houston", region: "TX", postal_code: "77001", customer_code: "C9" });
    // the store's own notes stay; only our earlier line is replaced
    expect(post.body!.description.split("\n")).toEqual(["Joined at the counter", expect.stringMatching(/^Permission to contact: Yes/)]);
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(1); // no second customer for the same phone
    expect(pos).toHaveLength(4);
    expect(d.getDeskCustomer(id)).toMatchObject({ posId: "9", posPoints: "25", posError: null });
  });

  it("sends the mailing address the office typed on the customer's order", async () => {
    process.env.SALESPLAY_TOKEN = "test-key";
    const calls = fakePos([{ id: "9", name: "Sara Khan", phone: "7135550123", address: "1 Old Road", city: "Dallas", region: "TX" }]);
    const id = signIn();
    const masterId = m.createMaster({ name: "Naeem", pin: "1" });
    o.createOrder({ customerName: "Sara Khan", myDueDate: "2027-03-01", karigarDueDate: "2027-02-20", masterId, details: "secret order note", deskCustomerId: id, orderForm: { address: "12 New Street", city: "Houston", price: "395", deposit: "50%" } }, [], { draft: true });
    expect(await p.syncDeskCustomer(id)).toBe("sent");
    const body = calls.find((c) => c.method === "POST")!.body!;
    expect(body).toMatchObject({ address: "12 New Street", city: "Houston", region: "TX" }); // the state was not typed: the POS's stays
    // nothing about the order goes to the POS: no price, deposit or notes
    const sent = JSON.stringify(body);
    expect(sent).not.toContain("395");
    expect(sent).not.toContain("50%");
    expect(sent).not.toContain("secret order note");
  });

  it("writes the problem down instead of failing, and clears it when a later try works", async () => {
    process.env.SALESPLAY_TOKEN = "bad-key";
    const id = signIn({ phone: "832 555 0199" });
    fakePos([], { status: 401 });
    expect(await p.syncDeskCustomer(id)).toBe("error");
    expect(d.getDeskCustomer(id)!.posError).toBe("The POS did not accept the key.");

    fakePos([], { fail: true });
    expect(await p.syncDeskCustomer(id)).toBe("error");
    expect(d.getDeskCustomer(id)!.posError).toBe("The POS could not be reached.");

    fakePos([]);
    expect(await p.syncDeskCustomer(id)).toBe("sent");
    expect(d.getDeskCustomer(id)).toMatchObject({ posError: null, posId: "100" });
    expect(await p.syncDeskCustomer(999999)).toBe("not-found");
  });

  it("keeps the shared notes and puts in one line of ours", () => {
    const line = p.consentLine(true, new Date(2026, 11, 15));
    expect(line).toBe("Permission to contact: Yes (15 Dec 2026)");
    expect(p.notesWithConsent("", line)).toBe(line);
    expect(p.notesWithConsent("VIP\r\nPermission to contact: No (1 Jan 2026)\nLikes maroon", line)).toBe(`VIP\nLikes maroon\n${line}`);
    expect(sp.last10("+1 (713) 555-0123")).toBe("7135550123");
  });
});
