import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import os from "node:os";
import path from "node:path";

process.env.DATABASE_URL = ":memory:";
process.env.UPLOAD_DIR = path.join(os.tmpdir(), `shipment-files-test-${Date.now()}`);

let t: typeof import("./templates");
let o: typeof import("./orders");
let h: typeof import("./history");
let m: typeof import("./masters");
let sh: typeof import("./shipping");
let f: typeof import("./shipment-files");
let st: typeof import("./storage");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  t = await import("./templates");
  o = await import("./orders");
  h = await import("./history");
  m = await import("./masters");
  sh = await import("./shipping");
  f = await import("./shipment-files");
  st = await import("./storage");
});

async function picture() {
  const sharp = (await import("sharp")).default;
  const buf = await sharp({ create: { width: 40, height: 40, channels: 3, background: "red" } }).png().toBuffer();
  return new File([new Uint8Array(buf)], "courier slip.png", { type: "image/png" });
}
const pdf = (name = "bill.pdf") => new File([new TextEncoder().encode("%PDF-1.4 test")], name, { type: "application/pdf" });

/** A shipment of one item, sent or still in the master's cart. */
function shipment(send: boolean) {
  const main = t.createMainCategory("S" + Math.random(), "#000000");
  t.createSubCategory(main, "Sherwani", "#111111");
  const tplId = t.listCategoryTree().find((c) => c.id === main)!.subs[0].template.id;
  const master = m.createMaster({ name: "M" + Math.random(), pin: "1" });
  const orderId = o.createOrder({ customerName: "C", myDueDate: "2099-01-01", karigarDueDate: "2099-01-01", masterId: master, details: "" }, [
    { templateId: tplId, label: "Sherwani", snapshot: t.templateForItem(tplId)!.snapshot, values: {} },
  ]);
  h.confirmOrder(master, orderId);
  const ids = o.listItems(orderId).map((i) => i.id);
  const sid = sh.startShipment(master, orderId)!;
  sh.saveShipmentItems(master, sid, ids, ids);
  if (send) expect(sh.submitShipment(master, sid).ok).toBe(true);
  return sid;
}

describe("the office's files on a shipment", () => {
  it("takes pictures and PDFs, refuses anything else, and lets the office rename and delete them", async () => {
    const sid = shipment(true);
    expect(await f.addShipmentFile(sid, pdf())).toBeNull();
    expect(await f.addShipmentFile(sid, await picture())).toBeNull();
    expect(await f.addShipmentFile(sid, new File([new Uint8Array([1, 2, 3])], "notes.txt", { type: "text/plain" }))).toMatch(/could not be added/);
    expect(await f.addShipmentFile(sid, new File([new Uint8Array([1, 2, 3])], "fake.pdf", { type: "application/pdf" }))).toMatch(/not a PDF/);

    const [bill, slip] = f.shipmentFilesOf([sid]).get(sid)!;
    expect([bill.name, bill.kind, slip.name, slip.kind]).toEqual(["bill", "pdf", "courier slip", "image"]);
    expect(slip.thumbKey).toBeTruthy();
    expect(await st.get(bill.fileKey)).not.toBeNull();

    expect(f.renameShipmentFile(bill.id, "   ")).toMatch(/Type a name/);
    expect(f.renameShipmentFile(bill.id, "  Courier   bill  ")).toBeNull();
    expect(f.shipmentFile(bill.id)!.name).toBe("Courier bill");

    await f.removeShipmentFile(slip.id);
    expect(f.shipmentFilesOf([sid]).get(sid)!.map((x) => x.name)).toEqual(["Courier bill"]);
    expect(await st.get(slip.fileKey)).toBeNull(); // the file itself is gone too
    expect(await st.get(slip.thumbKey!)).toBeNull();
  });

  it("only a sent shipment takes files, and another shipment's files stay apart", async () => {
    const draft = shipment(false);
    expect(await f.addShipmentFile(draft, pdf())).toMatch(/not found/);
    expect(await f.addShipmentFile(99999, pdf())).toMatch(/not found/);
    const a = shipment(true);
    const b = shipment(true);
    await f.addShipmentFile(a, pdf("a.pdf"));
    expect(f.shipmentFilesOf([a, b]).get(b)).toBeUndefined();
    expect(f.shipmentFilesOf([])).toEqual(new Map());
  });
});
