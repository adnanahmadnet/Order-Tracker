"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { addShipmentFile, removeShipmentFile, renameShipmentFile } from "@/lib/shipment-files";

export type FilesResult = { error?: string; added?: number };

/** Adds the chosen pictures and PDFs to a sent shipment. A file that cannot be taken is named; the others are still added. */
export async function addShipmentFilesAction(f: FormData): Promise<FilesResult> {
  await requireAdmin();
  const shipmentId = Number(f.get("shipmentId"));
  const files = f.getAll("files").filter((x): x is File => x instanceof File && x.size > 0);
  const problems: string[] = [];
  let added = 0;
  for (const file of files) {
    const problem = await addShipmentFile(shipmentId, file);
    if (problem) problems.push(problem);
    else added++;
  }
  revalidatePath("/admin/shipments");
  return { added, error: problems.join(" ") || undefined };
}

export async function renameShipmentFileAction(id: number, name: string): Promise<FilesResult> {
  await requireAdmin();
  const problem = renameShipmentFile(Number(id), String(name));
  revalidatePath("/admin/shipments");
  return problem ? { error: problem } : {};
}

export async function deleteShipmentFileAction(id: number): Promise<FilesResult> {
  await requireAdmin();
  await removeShipmentFile(Number(id));
  revalidatePath("/admin/shipments");
  return {};
}
