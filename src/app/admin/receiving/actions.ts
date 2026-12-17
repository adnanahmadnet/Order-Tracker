"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { createReceiver, reissueReceiverLink, setReceiverActive, setReceiverPin } from "@/lib/receivers";
import { resolveIssue } from "@/lib/receiving";

export async function addReceiverAction(f: FormData) {
  await requireAdmin();
  const res = createReceiver({ name: String(f.get("name") ?? ""), pin: String(f.get("pin") ?? "") });
  redirect(`/admin/receiving${res === "saved" ? "?saved=added" : `?e=${res}`}`);
}

export async function setReceiverPinAction(f: FormData) {
  await requireAdmin();
  const ok = setReceiverPin(Number(f.get("id")), String(f.get("pin") ?? ""));
  redirect(`/admin/receiving${ok ? "?saved=pin" : "?e=no-pin"}`);
}

export async function reissueReceiverLinkAction(f: FormData) {
  await requireAdmin();
  reissueReceiverLink(Number(f.get("id")));
  redirect("/admin/receiving?saved=link");
}

export async function setReceiverActiveAction(f: FormData) {
  await requireAdmin();
  setReceiverActive(Number(f.get("id")), f.get("active") === "1");
  redirect("/admin/receiving");
}

/** "Dealt with" on a difference (or opens it again). `back` = where to go afterwards: the Receiving page or the customer. */
export async function resolveIssueAction(f: FormData) {
  await requireAdmin();
  resolveIssue(Number(f.get("checkId")), f.get("on") === "1");
  const back = String(f.get("back") ?? "");
  redirect(back.startsWith("/admin/") ? back : "/admin/receiving");
}
