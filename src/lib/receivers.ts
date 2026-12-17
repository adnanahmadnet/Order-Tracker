import { eq } from "drizzle-orm";
import { db } from "@/db";
import { receivers } from "@/db/schema";
import { hashPin, newToken } from "./pin";

/** The shop's receiving employees: each has his own link and PIN, like a master. They see nothing else of the app. */

export function createReceiver(input: { name: string; pin: string }): "saved" | "no-name" | "no-pin" {
  const name = input.name.trim();
  if (!name) return "no-name";
  if (!input.pin.trim()) return "no-pin";
  db.insert(receivers).values({ name, token: newToken(), pinHash: hashPin(input.pin), sessionSecret: newToken() }).run();
  return "saved";
}

export function listReceivers() {
  return db.select().from(receivers).orderBy(receivers.name).all();
}

export function getReceiverByToken(token: string) {
  return db.select().from(receivers).where(eq(receivers.token, token)).get();
}

/** The office sets a new PIN. Signs him out everywhere. */
export function setReceiverPin(id: number, pin: string): boolean {
  if (!pin.trim()) return false;
  db.update(receivers).set({ pinHash: hashPin(pin), sessionSecret: newToken() }).where(eq(receivers.id, id)).run();
  return true;
}

/** Lost link: a new address, the old one stops working. */
export function reissueReceiverLink(id: number) {
  db.update(receivers).set({ token: newToken(), sessionSecret: newToken() }).where(eq(receivers.id, id)).run();
}

export function setReceiverActive(id: number, active: boolean) {
  db.update(receivers).set({ active }).where(eq(receivers.id, id)).run();
}
