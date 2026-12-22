"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { deleteDeskCustomer, newDeskLink, updateDeskCustomer } from "@/lib/desk";
import { syncDeskCustomer, syncDeskCustomerSoon } from "@/lib/pos-sync";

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

/** "Edit" on a sign-in: the office corrects the name, email or phone. A refused change keeps the form open. */
export async function editDeskCustomerAction(f: FormData) {
  await requireAdmin();
  const id = Number(f.get("id"));
  const res = updateDeskCustomer(id, { firstName: f.get("firstName"), lastName: f.get("lastName"), email: f.get("email"), phone: f.get("phone") });
  if (res === "not-found") redirect("/admin/front-desk?note=pos-not-found");
  const open = f.get("start") ? `&start=${id}` : ""; // edited with this person's form open: stay on it
  if (res !== "saved") redirect(`/admin/front-desk?edit=${id}${open}&err=${encodeURIComponent(res.error)}#desk-${id}`);
  syncDeskCustomerSoon(id); // the POS customer gets the corrected details
  redirect(`/admin/front-desk?note=edited${open}#desk-${id}`);
}

/** "Send to POS" / "Try again" on a sign-in: sends it now and says how it went. */
export async function sendToPosAction(f: FormData) {
  await requireAdmin();
  const res = await syncDeskCustomer(Number(f.get("id")));
  redirect(`/admin/front-desk?note=pos-${res}`);
}
