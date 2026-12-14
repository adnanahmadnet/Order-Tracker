"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { deleteDeskCustomer, newDeskLink } from "@/lib/desk";
import { syncDeskCustomer } from "@/lib/pos-sync";

/** A new secret address for the counter tablet; the old one stops working. */
export async function newDeskLinkAction() {
  await requireAdmin();
  newDeskLink();
  redirect("/admin/front-desk?note=new-link");
}

/** Removes a sign-in made by mistake (only one that no customer was started from). */
export async function deleteDeskCustomerAction(f: FormData) {
  await requireAdmin();
  const res = deleteDeskCustomer(Number(f.get("id")));
  redirect(`/admin/front-desk?note=${res}`);
}

/** "Send to POS" / "Try again" on a sign-in: sends it now and says how it went. */
export async function sendToPosAction(f: FormData) {
  await requireAdmin();
  const res = await syncDeskCustomer(Number(f.get("id")));
  redirect(`/admin/front-desk?note=pos-${res}`);
}
