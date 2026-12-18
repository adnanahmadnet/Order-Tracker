import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { shipmentFiles, shipments } from "@/db/schema";
import { pdfProblem } from "./order-files";
import { processImage, randomKey, remove, save } from "./storage";

/**
 * Files the office adds to a sent shipment: the bill as a picture or a PDF, a courier slip, anything about that
 * shipment. Office only: no master screen, API, printout or message reads them. The office can rename and delete them.
 */
export type ShipmentFile = typeof shipmentFiles.$inferSelect;
export const FILE_NAME_MAX = 80;

const tidyName = (name: string) => name.replace(/[\\/"]/g, "_").replace(/\s+/g, " ").trim().slice(0, FILE_NAME_MAX);

/** The files of these shipments, oldest first, by shipment. */
export function shipmentFilesOf(shipmentIds: number[]): Map<number, ShipmentFile[]> {
  const rows = shipmentIds.length ? db.select().from(shipmentFiles).where(inArray(shipmentFiles.shipmentId, shipmentIds)).orderBy(shipmentFiles.id).all() : [];
  const out = new Map<number, ShipmentFile[]>();
  for (const r of rows) out.set(r.shipmentId, [...(out.get(r.shipmentId) ?? []), r]);
  return out;
}

export function shipmentFile(id: number): ShipmentFile | null {
  return db.select().from(shipmentFiles).where(eq(shipmentFiles.id, id)).get() ?? null;
}

/**
 * Adds one file to a sent shipment: a PDF as it is (10 MB at most), a picture re-encoded like the office's other
 * pictures. Returns a message when the file cannot be taken, else null.
 */
export async function addShipmentFile(shipmentId: number, file: File): Promise<string | null> {
  const s = db.select().from(shipments).where(eq(shipments.id, shipmentId)).get();
  if (!s || s.status !== "submitted") return "This shipment was not found.";
  const shown = file.name || "file";
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (isPdf) {
    const problem = await pdfProblem(file);
    if (problem) return problem;
    const fileKey = randomKey(`shipments/${shipmentId}`, "pdf");
    await save(fileKey, Buffer.from(await file.arrayBuffer()));
    db.insert(shipmentFiles).values({ shipmentId, name: tidyName(shown.replace(/\.pdf$/i, "")) || "PDF", kind: "pdf", fileKey, bytes: file.size }).run();
    return null;
  }
  const out = await processImage(Buffer.from(await file.arrayBuffer()), "sharp");
  if (!out) return `${shown} could not be added. Use a picture (JPG or PNG, 12 MB at most) or a PDF.`;
  const fileKey = randomKey(`shipments/${shipmentId}`, "webp");
  const thumbKey = randomKey(`shipments/${shipmentId}`, "webp");
  await save(fileKey, out.image);
  await save(thumbKey, out.thumb);
  db.insert(shipmentFiles).values({ shipmentId, name: tidyName(shown.replace(/\.[a-z0-9]+$/i, "")) || "Picture", kind: "image", fileKey, thumbKey, bytes: out.image.length }).run();
  return null;
}

/** A new name for a file. Returns a message when it is empty, else null. */
export function renameShipmentFile(id: number, name: string): string | null {
  const n = tidyName(name);
  if (!n) return "Type a name for the file.";
  db.update(shipmentFiles).set({ name: n }).where(eq(shipmentFiles.id, id)).run();
  return null;
}

/** Deletes a file the office added, for good. */
export async function removeShipmentFile(id: number): Promise<void> {
  const row = shipmentFile(id);
  if (!row) return;
  db.delete(shipmentFiles).where(eq(shipmentFiles.id, row.id)).run();
  await remove(row.fileKey);
  if (row.thumbKey) await remove(row.thumbKey);
}
