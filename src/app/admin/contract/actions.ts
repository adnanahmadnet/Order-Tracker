"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { saveContractTemplate } from "@/lib/contract";
import { newReviewLink, setReviewOrder } from "@/lib/review";

/** Saves the contract template (title, words, which order details show). */
export async function saveContractTemplateAction(f: FormData) {
  await requireAdmin();
  let raw: unknown = {};
  try {
    raw = JSON.parse(String(f.get("template") ?? "{}"));
  } catch {
    // nonsense in the box: the usual template is saved
  }
  saveContractTemplate(raw);
  redirect("/admin/contract?saved=1");
}

/** A new secret address for the review page; the old one stops working. */
export async function newReviewLinkAction() {
  await requireAdmin();
  newReviewLink();
  redirect("/admin/contracts?review=link");
}

/**
 * Puts one customer's contract on the review page (orderId), or goes back to the latest draft (no orderId). `back` is
 * the page to return to.
 */
export async function setReviewOrderAction(f: FormData) {
  await requireAdmin();
  const id = Number(f.get("orderId")) || null;
  const ok = setReviewOrder(id);
  const back = String(f.get("back") ?? "");
  const to = back.startsWith("/admin/") ? back : "/admin/contracts";
  redirect(`${to}${to.includes("?") ? "&" : "?"}review=${ok ? (id ? "shown" : "latest") : "refused"}`);
}
