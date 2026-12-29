import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

// real files in a folder of our own: never data/app.db
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "desk-move-test-"));
process.env.DATABASE_URL = path.join(dir, "app.db");
process.env.UPLOAD_DIR = path.join(dir, "uploads");
process.env.ADMIN_PASSWORD = "main-password-1";
process.env.SESSION_SECRET = "a-long-secret-for-the-tests-0123456789";

const flag = globalThis as unknown as { __workspaceServer?: boolean };

const { db, closeDb } = await import("@/db");
const { deskCustomers, orders, orderMasters, studioConsultations, studioPhotos } = await import("@/db/schema");
const { createMaster } = await import("./masters");
const { addDeskCustomer, listDeskCustomers } = await import("./desk");
const { createOrder } = await import("./orders");
const storage = await import("./storage");
const { createWorkspace, inWorkspace } = await import("./workspaces");
const { moveDeskCustomer, unmovableDesk } = await import("./desk-move");

let code = "";
const person = (phone: string, firstName = "Will") => addDeskCustomer({ firstName, lastName: "Smith", email: "", phone, consent: false });
const draftFor = (deskId: number, masterId = 0) =>
  createOrder({ customerName: "Will Smith", myDueDate: "", karigarDueDate: "", masterId, details: "", deskCustomerId: deskId, body: { rows: [{ name: "Chest", value: "40", note: "" }] } } as never, [], { draft: true });

beforeAll(() => {
  migrate(db, { migrationsFolder: "./drizzle" });
  flag.__workspaceServer = true;
  const made = createWorkspace({ name: "Women", password: "second-password-1" });
  if (!made.ok) throw new Error(made.error);
  code = made.code;
  createMaster({ name: "Main master", pin: "1111" });
});

afterAll(() => {
  flag.__workspaceServer = undefined;
  for (const c of ["", code]) closeDb(c);
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("moving a Front desk person to another workspace", () => {
  it("refuses the same workspace, an unknown one and an unknown person", async () => {
    const id = person("+17135550001");
    expect(await moveDeskCustomer(id, "")).toEqual({ ok: false, error: "same" });
    expect(await moveDeskCustomer(id, "zzzz")).toEqual({ ok: false, error: "unknown" });
    expect(await moveDeskCustomer(99999, code)).toEqual({ ok: false, error: "not-found" });
  });

  it("moves the sign-in with what the studio sent and its photos, and leaves nothing behind", async () => {
    const id = person("+17135550002");
    const visit = db.insert(studioConsultations).values({ deskCustomerId: id, externalId: "poshak-studio-men-7135550002", ref: "M-1042", dept: "men" }).returning().get();
    await storage.save("studio/1/a.webp", Buffer.from("picture"));
    await storage.save("studio/1/b.webp", Buffer.from("thumb"));
    db.insert(studioPhotos).values({ consultationId: visit.id, fileKey: "studio/1/a.webp", thumbKey: "studio/1/b.webp", bytes: 7 }).run();

    const res = await moveDeskCustomer(id, code);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.name).toBe("Will Smith");

    // gone here, with its files
    expect(db.select().from(deskCustomers).where(eq(deskCustomers.id, id)).get()).toBeUndefined();
    expect(db.select().from(studioConsultations).where(eq(studioConsultations.deskCustomerId, id)).all()).toEqual([]);
    await new Promise((r) => setTimeout(r, 100)); // the photo files are removed just after the rows
    expect(await storage.get("studio/1/a.webp")).toBeNull();

    // there, with the same details and a readable photo
    const there = await inWorkspace(code, async () => {
      const p = db.select().from(deskCustomers).where(eq(deskCustomers.id, res.deskId)).get();
      const v = db.select().from(studioConsultations).where(eq(studioConsultations.deskCustomerId, res.deskId)).all();
      const ph = db.select().from(studioPhotos).where(eq(studioPhotos.consultationId, v[0].id)).all();
      return { p, v, bytes: (await storage.get(ph[0].fileKey))?.toString() };
    });
    expect(there.p?.phone).toBe("+17135550002");
    expect(there.v.map((v) => [v.ref, v.dept, v.externalId])).toEqual([["M-1042", "men", "poshak-studio-men-7135550002"]]);
    expect(there.bytes).toBe("picture");
  });

  it("takes an unsent customer with no items along (body measurements), once that workspace has a master", async () => {
    const id = person("+17135550003");
    const orderId = draftFor(id);
    expect(await moveDeskCustomer(id, code)).toEqual({ ok: false, error: "master" });
    expect(db.select().from(orders).where(eq(orders.id, orderId)).get()).toBeDefined(); // nothing changed

    inWorkspace(code, () => createMaster({ name: "Women master", pin: "2222" }));
    const res = await moveDeskCustomer(id, code);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(db.select().from(orders).where(eq(orders.id, orderId)).get()).toBeUndefined();

    const there = inWorkspace(code, () => ({
      list: listDeskCustomers().find((r) => r.id === res.deskId),
      order: db.select().from(orders).where(eq(orders.deskCustomerId, res.deskId)).get(),
      masters: db.select().from(orderMasters).all(),
    }));
    expect(there.list?.orders.length).toBe(1);
    expect(there.order?.orderNumber).toBe(1); // that workspace's own numbering
    expect(there.order?.sentAt).toBeNull();
    expect(there.order?.body).toEqual({ rows: [{ name: "Chest", value: "40", note: "" }] });
    expect(there.masters).toEqual([]); // no master chosen there yet

    // undo: the same move the other way
    const back = await inWorkspace(code, () => moveDeskCustomer(res.deskId, ""));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(db.select().from(orders).where(eq(orders.deskCustomerId, back.deskId)).get()?.body).toEqual({ rows: [{ name: "Chest", value: "40", note: "" }] });
    expect(inWorkspace(code, () => db.select().from(deskCustomers).where(eq(deskCustomers.id, res.deskId)).get())).toBeUndefined();
  });

  it("keeps a person whose customer was sent to a master", async () => {
    const id = person("+17135550004");
    const masterId = db.select().from((await import("@/db/schema")).masters).get()!.id;
    createOrder({ customerName: "Will Smith", myDueDate: "2027-01-10", karigarDueDate: "2027-01-05", masterId, details: "", deskCustomerId: id } as never, []);
    expect(unmovableDesk([id]).has(id)).toBe(true);
    expect(await moveDeskCustomer(id, code)).toEqual({ ok: false, error: "busy" });
    expect(db.select().from(deskCustomers).where(eq(deskCustomers.id, id)).get()).toBeDefined();
  });

  it("adds a returning person's new visit and customer to the card they already have there", async () => {
    const ext = "poshak-studio-women-7135550005";
    // she was moved before: her card and first visit are in the other workspace
    const card = inWorkspace(code, () => {
      const c = person("+17135550005", "Sara");
      db.insert(studioConsultations).values({ deskCustomerId: c, externalId: ext, ref: "W-1", dept: "women", notes: "first visit" }).run();
      db.insert(studioConsultations).values({ deskCustomerId: c, externalId: "older", ref: "W-0", dept: "women" }).run();
      return c;
    });
    // the studio sends again, under the same id: a new sign-in in the first workspace
    const id = person("+17135550005", "Sara typed again");
    const visit = db.insert(studioConsultations).values({ deskCustomerId: id, externalId: ext, ref: "W-2", dept: "women", notes: "new requirements" }).returning().get();
    await storage.save("studio/9/a.webp", Buffer.from("new picture"));
    await storage.save("studio/9/b.webp", Buffer.from("new thumb"));
    db.insert(studioPhotos).values({ consultationId: visit.id, fileKey: "studio/9/a.webp", thumbKey: "studio/9/b.webp", bytes: 11 }).run();
    draftFor(id);

    const res = await moveDeskCustomer(id, code);
    expect(res).toMatchObject({ ok: true, deskId: card, merged: true });
    expect(db.select().from(deskCustomers).where(eq(deskCustomers.id, id)).get()).toBeUndefined();

    const there = inWorkspace(code, () => ({
      people: db.select().from(deskCustomers).where(eq(deskCustomers.phone, "+17135550005")).all(),
      visits: db.select().from(studioConsultations).where(eq(studioConsultations.deskCustomerId, card)).orderBy(studioConsultations.id).all(),
      photos: db.select().from(studioPhotos).all().filter((p) => p.bytes === 11),
      drafts: db.select().from(orders).where(eq(orders.deskCustomerId, card)).all(),
    }));
    expect(there.people.map((p) => p.firstName)).toEqual(["Sara"]); // one card, with the name it had
    expect(there.visits.map((v) => [v.externalId, v.ref, v.notes])).toEqual([[ext, "W-2", "new requirements"], ["older", "W-0", ""]]);
    expect(there.photos.map((p) => p.consultationId)).toEqual([there.visits[0].id]);
    expect(there.drafts.length).toBe(1);
  });

  it("refuses when a visit with the same id is on another person's card there", async () => {
    inWorkspace(code, () => {
      const other = person("+17135550066", "Other");
      db.insert(studioConsultations).values({ deskCustomerId: other, externalId: "clash-1" }).run();
    });
    const id = person("+17135550006");
    db.insert(studioConsultations).values({ deskCustomerId: id, externalId: "clash-1" }).run();
    expect(await moveDeskCustomer(id, code)).toEqual({ ok: false, error: "phone" });
    expect(db.select().from(deskCustomers).where(eq(deskCustomers.id, id)).get()).toBeDefined();
  });
});
