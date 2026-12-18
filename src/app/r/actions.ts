"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SECURE } from "@/lib/config";
import { clearFailures, isLocked, recordFailure, verifyPin } from "@/lib/pin";
import { getReceiverByToken } from "@/lib/receivers";
import { requireReceiver } from "@/lib/receiver-session";
import { customerStillWaiting, markMissing, receiveItem, saveReceived } from "@/lib/receiving";
import { GOOD } from "@/lib/receiving-compare";

/** The receiving employee's sign-in: his link plus his PIN, like a master. */
export async function receiverPinAction(f: FormData) {
  const token = String(f.get("token") ?? "");
  const pin = String(f.get("pin") ?? "");
  const r = getReceiverByToken(token);
  if (!r || !r.active) redirect(`/r/${token}`);
  const key = `r:${token}`;
  if (isLocked(key)) redirect(`/r/${token}?e=locked`);
  if (!verifyPin(pin, r.pinHash)) {
    recordFailure(key);
    redirect(`/r/${token}?e=wrong`);
  }
  clearFailures(key);
  (await cookies()).set(`rs_${token}`, r.sessionSecret, { httpOnly: true, sameSite: "lax", secure: COOKIE_SECURE, path: "/", maxAge: 60 * 60 * 24 * 365 });
  redirect(`/r/${token}`);
}

/** Where he goes back to: the same list, the same item open. */
function back(f: FormData, extra = "", tabNow?: "waiting" | "done"): never {
  const token = String(f.get("token") ?? "");
  const tab = tabNow ?? (f.get("tab") === "done" ? "done" : "waiting");
  const q = String(f.get("q") ?? "");
  const item = Number(f.get("itemId")) || 0;
  const qs = new URLSearchParams({ tab });
  if (q) qs.set("q", q);
  if (item) qs.set("open", String(item));
  if (extra) qs.set("note", extra);
  redirect(`/r/${token}?${qs.toString()}#item-${item}`);
}

/**
 * One item: he types what he found in the boxes the office chose, and presses Received (saves them and ticks the item in),
 * Save (only what he found) or Not received (takes the tick back). Nothing here ticks a whole order.
 */
export async function receiveAction(f: FormData) {
  const token = String(f.get("token") ?? "");
  const r = await requireReceiver(token);
  if (!r) redirect(`/r/${token}`);
  const itemId = Number(f.get("itemId"));
  const intent = String(f.get("intent") ?? "");
  // "Not in the box": the master sent it, but it was not there (or he takes that report back)
  if (intent === "missing" || intent === "unmissing") {
    const ok = markMissing(itemId, r.id, intent === "missing", String(f.get("missingNote") ?? ""));
    back(f, ok ? intent : "not-sent");
  }
  const entries: Record<string, string> = {};
  // a box with several ticks (choose many) sends one value per tick: they become lines
  for (const k of new Set([...f.keys()].filter((x) => x.startsWith("v:")))) {
    entries[k.slice(2)] = f.getAll(k).map(String).map((x) => x.trim()).filter(Boolean).join("\n");
  }
  // "Raise issue": what he wrote is wrong with a box
  const notes: Record<string, string> = {};
  for (const [k, v] of f.entries()) if (typeof v === "string" && k.startsWith("n:")) notes[k.slice(2)] = v;
  // the screen has no "what you found" box any more: only a raised issue marks a problem, so an old count is cleared
  for (const k of Object.keys(notes)) if (!(k in entries)) entries[k] = "";
  // the tick: this box is right (never together with an issue on the same box)
  for (const [k, v] of f.entries()) if (k.startsWith("ok:") && v === "1" && !(notes[k.slice(3)] ?? "").trim()) entries[k.slice(3)] = GOOD;
  if (intent !== "untick") {
    if (!saveReceived(itemId, r.id, entries, notes)) back(f, "not-sent");
    if (intent === "receive" && !receiveItem(itemId, true)) back(f, "not-sent");
    // after the last tick the customer is under Received: go there, so the item he just did is still in front of him
    back(f, intent === "receive" ? "received" : intent === "report" ? "reported" : "saved",customerStillWaiting(itemId) ? "waiting" : "done");
  }
  const ok = receiveItem(itemId, false);
  back(f, ok ? "untick" : "told", customerStillWaiting(itemId) ? "waiting" : "done");
}
