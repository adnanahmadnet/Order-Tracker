import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { deskCustomers, orders } from "@/db/schema";
import { newToken } from "./pin";
import { getSetting, setSetting } from "./settings";
import { deleteConsultationsOf } from "./studio";

/**
 * The Front desk: the page on the counter tablet where a walk-in customer types their name, email and phone number and
 * says whether we may contact them. Office only; nothing here reaches a master.
 */

const TOKEN_KEY = "desk_token";

/** The sentence next to the tick box. It is saved with every sign-in, so we always know what the customer agreed to. */
export const CONSENT_TEXT = "I agree to be contacted about my order by email, phone or text message.";

/** The secret part of the tablet's address (`/desk/<token>`); made the first time it is asked for. */
export function deskToken(): string {
  const saved = getSetting(TOKEN_KEY);
  if (saved) return saved;
  const fresh = newToken();
  setSetting(TOKEN_KEY, fresh);
  return fresh;
}

/** A new address for the tablet; the old one stops working. */
export function newDeskLink(): string {
  const fresh = newToken();
  setSetting(TOKEN_KEY, fresh);
  return fresh;
}

export const isDeskToken = (token: string): boolean => !!token && token === getSetting(TOKEN_KEY);

export type DeskInput = { firstName: string; lastName: string; email: string; phone: string; consent: boolean };

/**
 * A US phone number as the POS wants it: "+1" and ten digits, nothing else. "(713) 542-5319", "713-542-5319" and
 * "+1 713 542 5319" all give "+17135425319". Null when it is not ten digits (after an optional leading 1).
 */
export function usPhone(raw: unknown): string | null {
  const typed = String(raw ?? "");
  if (/[^\d\s()+.-]/.test(typed)) return null;
  let digits = typed.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  return digits.length === 10 ? `+1${digits}` : null;
}

/**
 * A customer's phone as the office types it: a US number as above, or any other with + and its country code
 * ("+92 300 1234567"), because WhatsApp needs the country. "" when empty, null when it is neither.
 */
export function officePhone(raw: unknown): string | null {
  const typed = String(raw ?? "").trim();
  if (!typed) return "";
  const digits = typed.replace(/\D/g, "");
  if (typed.startsWith("+") && !digits.startsWith("1")) return /^[\d\s()+.-]+$/.test(typed) && digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  return usPhone(typed);
}

const tidy = (v: unknown, max: number) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What the customer typed, tidied; or the sentence to show when something is missing or wrong. */
export function cleanDesk(raw: { firstName?: unknown; lastName?: unknown; email?: unknown; phone?: unknown; consent?: unknown }): { value: DeskInput } | { error: string } {
  const value: DeskInput = {
    firstName: tidy(raw.firstName, 60),
    lastName: tidy(raw.lastName, 60),
    email: tidy(raw.email, 120).toLowerCase(),
    phone: tidy(raw.phone, 30),
    consent: raw.consent === true || raw.consent === "1" || raw.consent === "on",
  };
  if (!value.firstName || !value.lastName) return { error: "Please write your first and last name." };
  // the phone number is how the POS knows a customer, so it is needed (the email is not)
  if (!value.phone) return { error: "Please write your phone number." };
  const phone = usPhone(value.phone);
  if (!phone) return { error: "Please write a 10-digit phone number." };
  if (value.email && !EMAIL.test(value.email)) return { error: "Please check your email address." };
  return { value: { ...value, phone } };
}

/** Saves a sign-in from the tablet. The consent sentence is stored as it was shown, whatever the answer. */
export function addDeskCustomer(input: DeskInput): number {
  return db
    .insert(deskCustomers)
    .values({ ...input, consentText: CONSENT_TEXT })
    .returning({ id: deskCustomers.id })
    .get().id;
}

export function getDeskCustomer(id: number) {
  return db.select().from(deskCustomers).where(eq(deskCustomers.id, id)).get();
}

export const deskName = (c: { firstName: string; lastName: string }) => `${c.firstName} ${c.lastName}`.trim();

export type DeskOrder = { id: number; orderNumber: number; createdAt: Date };

/** Every sign-in, newest first, each with the customers (orders) the office started from it. */
export function listDeskCustomers() {
  const rows = db.select().from(deskCustomers).orderBy(desc(deskCustomers.id)).all();
  if (rows.length === 0) return [];
  const linked = db
    .select({ id: orders.id, orderNumber: orders.orderNumber, createdAt: orders.createdAt, deskCustomerId: orders.deskCustomerId })
    .from(orders)
    .where(inArray(orders.deskCustomerId, rows.map((r) => r.id)))
    .orderBy(orders.id)
    .all();
  return rows.map((r) => ({ ...r, orders: linked.filter((o) => o.deskCustomerId === r.id) as DeskOrder[] }));
}

/**
 * The office corrects a sign-in (a misspelt name, a wrong number). The same checks as on the tablet. The permission
 * to contact is the customer's own answer, so it is never changed here.
 */
export function updateDeskCustomer(id: number, raw: { firstName?: unknown; lastName?: unknown; email?: unknown; phone?: unknown }): "saved" | "not-found" | { error: string } {
  const row = getDeskCustomer(id);
  if (!row) return "not-found";
  const res = cleanDesk({ ...raw, consent: row.consent });
  if ("error" in res) return res;
  const { firstName, lastName, email, phone } = res.value;
  db.update(deskCustomers).set({ firstName, lastName, email, phone }).where(eq(deskCustomers.id, id)).run();
  return "saved";
}

/** Removes a sign-in made by mistake. One that a customer was started from is kept (the customer points at it). */
export function deleteDeskCustomer(id: number): "deleted" | "in-use" {
  if (db.select({ id: orders.id }).from(orders).where(eq(orders.deskCustomerId, id)).get()) return "in-use";
  deleteConsultationsOf(id); // what the studio sent about them goes too
  db.delete(deskCustomers).where(eq(deskCustomers.id, id)).run();
  return "deleted";
}

/** The sign-ins nobody has started a customer from yet, newest first: they are waiting for the office. */
export function waitingDeskCustomers() {
  return listDeskCustomers().filter((r) => r.orders.length === 0);
}
