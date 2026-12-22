"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { newStudioKey } from "@/lib/studio";

/** "New key": the studio app must be given the new one; the old one stops working at once. */
export async function newStudioKeyAction() {
  await requireAdmin();
  newStudioKey();
  redirect("/admin/studio?note=new-key");
}
