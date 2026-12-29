"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { deleteDeskCustomer, newDeskLink, updateDeskCustomer } from "@/lib/desk";
import { syncDeskCustomer, syncDeskCustomerSoon } from "@/lib/pos-sync";
import { moveDeskCustomer } from "@/lib/desk-move";
import { currentWorkspace } from "@/lib/workspace-context";
import { inWorkspace, workspaceExists } from "@/lib/workspaces";

/** The workspace named in a form: "main" is the first one (its code is empty). */
const codeOf = (v: FormDataEntryValue | null) => (String(v ?? "") === "main" ? "" : String(v ?? ""));

/**
 * The workspace dropdown on a sign-in's card: moves the person (with what the studio sent and their unsent customers)
 * to the chosen workspace. No password of that workspace is asked (the user's choice, 29 Dec 2026).
 */
export async function moveDeskCustomerAction(f: FormData) {
  await requireAdmin();
  const id = Number(f.get("id"));
  const to = codeOf(f.get("to"));
  const res = await moveDeskCustomer(id, to);
  if (!res.ok) redirect(`/admin/front-desk?note=move-${res.error}${res.error === "not-found" ? "" : `#desk-${id}`}`);
  redirect(`/admin/front-desk?moved=${res.deskId}&mto=${encodeURIComponent(to || "main")}&mname=${encodeURIComponent(res.name)}${res.merged ? "&mm=1" : ""}`);
}

/** "Undo" in the notice after a move: brings that person back from the workspace they were moved to. */
export async function undoMoveDeskAction(f: FormData) {
  await requireAdmin();
  const here = currentWorkspace();
  const there = codeOf(f.get("in"));
  if (!workspaceExists(there) || there === here) redirect("/admin/front-desk?note=move-unknown");
  const res = await inWorkspace(there, () => moveDeskCustomer(Number(f.get("id")), here));
  if (!res.ok) redirect(`/admin/front-desk?note=move-back-${res.error === "not-found" || res.error === "busy" ? res.error : "failed"}`);
  redirect(`/admin/front-desk?note=move-undone#desk-${res.deskId}`);
}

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
