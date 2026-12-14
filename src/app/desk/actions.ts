"use server";

import { addDeskCustomer, cleanDesk, isDeskToken } from "@/lib/desk";
import { syncDeskCustomerSoon } from "@/lib/pos-sync";

export type DeskState = {
  done: number; // goes up with every saved sign-in, so the page can show "Thank you" and then start again
  name?: string; // the first name just saved, for the thank-you line
  error?: string;
  values?: Record<string, string>; // what was typed, shown again after a problem
};

/** Saves one sign-in from the counter tablet. Anyone holding the tablet's secret address may do this, nothing else. */
export async function saveDeskAction(prev: DeskState, f: FormData): Promise<DeskState> {
  const text = (k: string) => String(f.get(k) ?? "");
  const values = { firstName: text("firstName"), lastName: text("lastName"), email: text("email"), phone: text("phone"), consent: f.has("consent") ? "1" : "" };
  if (!isDeskToken(text("token"))) return { done: prev.done, values, error: "This page is out of date. Please ask a member of staff." };
  const res = cleanDesk({ ...values, consent: values.consent === "1" });
  if ("error" in res) return { done: prev.done, values, error: res.error };
  const id = addDeskCustomer(res.value);
  syncDeskCustomerSoon(id); // to the POS, without making the tablet wait
  return { done: prev.done + 1, name: res.value.firstName };
}
