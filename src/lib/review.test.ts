import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import sharp from "sharp";

process.env.DATABASE_URL = ":memory:";
process.env.UPLOAD_DIR = "./data/test-uploads";

let r: typeof import("./review");
let c: typeof import("./contract");
let o: typeof import("./orders");
let m: typeof import("./masters");
let storage: typeof import("./storage");
let masterId = 0;
let signature = "";

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  r = await import("./review");
  c = await import("./contract");
  o = await import("./orders");
  m = await import("./masters");
  storage = await import("./storage");
  masterId = m.createMaster({ name: "Naeem", pin: "1" });
  const png = await sharp({ create: { width: 40, height: 20, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.5 } } }).png().toBuffer();
  signature = `data:image/png;base64,${png.toString("base64")}`;
});

const order = (name: string, draft = true, details = "") =>
  o.createOrder({ customerName: name, myDueDate: "2027-03-01", karigarDueDate: "2027-02-20", masterId, details }, [], { draft });
const input = (name: string, details = "") => ({ customerName: name, myDueDate: "2027-03-01", karigarDueDate: "2027-02-20", masterId, details });

describe("the review page", () => {
  it("has its own secret address, apart from the front desk's", async () => {
    const d = await import("./desk");
    const token = r.reviewToken();
    expect(r.reviewToken()).toBe(token);
    expect(r.isReviewToken(token)).toBe(true);
    expect(r.isReviewToken(d.deskToken())).toBe(false);
    expect(r.isReviewToken("")).toBe(false);
    const next = r.newReviewLink();
    expect(r.isReviewToken(token)).toBe(false);
    expect(r.isReviewToken(next)).toBe(true);
  });

  it("shows nothing without a draft, then the draft saved last, or the customer the office chose", () => {
    expect(r.reviewTarget()).toBeNull();
    expect(r.currentReview()).toBeNull();
    const sent = order("Sent", false);
    expect(r.reviewTarget()).toBeNull(); // a sent customer is not shown by itself
    const a = order("Draft A");
    const b = order("Draft B");
    expect(r.reviewTarget()).toEqual({ orderId: b, chosen: false });
    o.updateOrder(a, input("Draft A", "saved again")); // A is now the one saved last
    expect(r.reviewTarget()?.orderId).toBe(a);

    expect(r.setReviewOrder(sent)).toBe(true); // the office may choose any customer that is not cancelled or archived
    expect(r.reviewTarget()).toEqual({ orderId: sent, chosen: true });
    expect(r.setReviewOrder(999999)).toBe(false);
    const gone = order("Cancelled");
    o.setStatus(gone, "cancelled");
    expect(r.setReviewOrder(gone)).toBe(false);
    expect(r.setReviewOrder(null)).toBe(true);
    expect(r.reviewTarget()?.chosen).toBe(false);
  });

  it("keeps a frozen copy with the signature, and tells when the customer's details changed afterwards", async () => {
    const id = order("Signer");
    r.setReviewOrder(id);
    const now = r.currentReview()!;
    expect(now.orderId).toBe(id);
    expect(r.contractState(id).status).toBe("none");

    // refused: no signature, a page that is not the one showing, something that is not a PNG
    expect(await r.signContract(id, now.hash, "")).toEqual({ ok: false, reason: "no-signature" });
    expect(await r.signContract(id, "old-hash", signature)).toEqual({ ok: false, reason: "changed" });
    expect(await r.signContract(id + 1000, now.hash, signature)).toEqual({ ok: false, reason: "changed" });
    expect(await r.signContract(id, now.hash, "data:image/png;base64,aGVsbG8=")).toEqual({ ok: false, reason: "no-signature" });
    expect(r.listContracts(id)).toHaveLength(0);

    const res = await r.signContract(id, now.hash, signature);
    expect(res.ok).toBe(true);
    const signed = r.listContracts(id)[0];
    expect(signed.data.customerName).toBe("Signer");
    expect((await storage.get(signed.signatureKey))?.subarray(1, 4).toString()).toBe("PNG");
    expect(r.contractState(id).status).toBe("signed");
    expect(r.reviewTarget()?.chosen ?? false).toBe(false); // the office's choice is used up
    expect(await r.signContract(id, now.hash, signature)).toEqual({ ok: false, reason: "changed" }); // not twice

    // editing something the customer cannot see (the notes are hidden by default) is not a change
    o.updateOrder(id, input("Signer", "office note"));
    expect(r.contractState(id).status).toBe("signed");
    // editing what they can see is; the signed copy stays as it was, and the contract can be signed again
    o.updateOrder(id, input("Signer Khan"));
    expect(r.contractState(id).status).toBe("changed");
    expect(r.getContract(signed.id)!.data.customerName).toBe("Signer");
    r.setReviewOrder(id);
    const again = r.currentReview()!;
    expect((await r.signContract(id, again.hash, signature)).ok).toBe(true);
    expect(r.listContracts(id).map((x) => x.data.customerName)).toEqual(["Signer Khan", "Signer"]);
    expect(r.contractState(id).status).toBe("signed");

    // a template change is a change too
    c.saveContractTemplate({ ...c.contractTemplate(), terms: "New terms" });
    expect(r.contractState(id).status).toBe("changed");
  });

  it("prints the Order Form: today's details to sign on paper, the signed copy while nothing changed", async () => {
    const pdf = await import("./contract-pdf");
    const id = order("Printer");
    expect(pdf.orderFormFor(999999)).toBeNull();
    expect(pdf.orderFormFor(id)!.signed).toBeUndefined();
    const blank = await pdf.orderFormResponse(pdf.orderFormFor(id)!, false);
    const no = o.getOrder(id)!.orderNumber;
    expect(blank.headers.get("content-disposition")).toBe(`attachment; filename="order-form-${no}.pdf"`);
    const images = async (res: Response) => (Buffer.from(await res.arrayBuffer()).toString("latin1").match(/\/Subtype \/Image/g) ?? []).length;
    expect(await images(blank)).toBe(0); // no signature on it

    r.setReviewOrder(id);
    await r.signContract(id, r.currentReview()!.hash, signature);
    const form = pdf.orderFormFor(id)!;
    expect(form.signed?.id).toBe(r.listContracts(id)[0].id);
    const signed = await pdf.orderFormResponse(form, true);
    expect(signed.headers.get("content-disposition")).toBe(`inline; filename="order-form-${no}-signed.pdf"`);
    expect(await images(signed)).toBeGreaterThan(0);

    // changed since: today's details again, without the old signature
    o.updateOrder(id, input("Printer Khan"));
    expect(pdf.orderFormFor(id)).toMatchObject({ data: { customerName: "Printer Khan" } });
    expect(pdf.orderFormFor(id)!.signed).toBeUndefined();
  });

  it("shows only the pictures of the customer on the page, and a deleted draft takes its contracts along", async () => {
    const id = order("Pictures");
    r.setReviewOrder(id);
    expect(r.reviewPhotoAllowed({ orderId: id, type: "reference" })).toBe(true);
    expect(r.reviewPhotoAllowed({ orderId: id, type: "bill" })).toBe(false);
    expect(r.reviewPhotoAllowed({ orderId: id + 1000, type: "reference" })).toBe(false);

    const now = r.currentReview()!;
    await r.signContract(id, now.hash, signature);
    const key = r.listContracts(id)[0].signatureKey;
    expect(await o.deleteDraft(id)).toBe(true);
    expect(r.listContracts(id)).toHaveLength(0);
    expect(await storage.get(key)).toBeNull();
  });

  it("lists every contract for the office: waiting drafts, approved and changed ones, with earlier signatures kept", async () => {
    c.saveContractTemplate({ ...c.contractTemplate(), terms: "Terms for the record test" });
    const waiting = order("Rec Waiting");
    const done = order("Rec Done");
    r.setReviewOrder(done);
    await r.signContract(done, r.currentReview()!.hash, signature);
    o.sendOrder(done); // sent to a master afterwards: the record stays
    const twice = order("Rec Twice");
    r.setReviewOrder(twice);
    await r.signContract(twice, r.currentReview()!.hash, signature);
    o.updateOrder(twice, input("Rec Twice Changed"));

    const recs = r.contractRecords();
    const of = (id: number) => recs.find((x) => x.orderId === id)!;
    expect(of(waiting)).toMatchObject({ status: "none", draft: true, latest: null });
    expect(of(done)).toMatchObject({ status: "signed", draft: false, showing: false });
    expect(of(twice).status).toBe("changed");
    expect(recs.some((x) => x.customerName === "Sent")).toBe(false); // sent and never signed: not a contract record

    r.setReviewOrder(twice);
    expect(r.contractRecords().find((x) => x.orderId === twice)!.showing).toBe(true);
    await r.signContract(twice, r.currentReview()!.hash, signature);
    const after = r.contractRecords().find((x) => x.orderId === twice)!;
    expect(after.status).toBe("signed");
    expect(after.earlier).toHaveLength(1);
    expect(after.earlier[0].data.customerName).toBe("Rec Twice");

    // the Customers list tags: only customers that signed are in the map
    const states = r.signedStates([waiting, done, twice]);
    expect([states.get(waiting), states.get(done), states.get(twice)]).toEqual([undefined, "signed", "signed"]);
    expect(r.signedStates([waiting]).size).toBe(0);
  });
});
