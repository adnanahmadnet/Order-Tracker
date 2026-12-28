"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { newStudioKey } from "@/lib/studio";
import { removeStudioPassword, setStudioPassword } from "@/lib/studio-access";

/** The studio's limited sign-in password: set it, change it (every studio iPad signs out) or switch it off. */
export async function setStudioPasswordAction(f: FormData) {
  await requireAdmin();
  const res = setStudioPassword(String(f.get("password") ?? ""));
  redirect(`/admin/studio?note=studio-${res}`);
}

export async function removeStudioPasswordAction() {
  await requireAdmin();
  removeStudioPassword();
  redirect("/admin/studio?note=studio-removed");
}

/** "New key": the studio app must be given the new one; the old one stops working at once. */
export async function newStudioKeyAction() {
  await requireAdmin();
  newStudioKey();
  redirect("/admin/studio?note=new-key");
}
