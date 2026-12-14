"use server";

import { isReviewToken, signContract } from "@/lib/review";

export type ReviewState = { done: number; error?: string };

/** The customer signed and pressed Confirm on the review page. Anyone holding that page's secret address may do this. */
export async function signContractAction(prev: ReviewState, f: FormData): Promise<ReviewState> {
  const text = (k: string) => String(f.get(k) ?? "");
  if (!isReviewToken(text("token"))) return { done: prev.done, error: "This page is out of date. Please ask a member of staff." };
  const res = await signContract(Number(text("orderId")), text("hash"), text("signature"));
  if (res.ok) return { done: prev.done + 1 };
  return { done: prev.done, error: res.reason === "changed" ? "The details were changed. Please read them again, then sign." : "Please sign in the box first." };
}
