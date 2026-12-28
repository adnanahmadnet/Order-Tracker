/**
 * The shop's POS (SalesPlay POS), kept behind this one small file so the rest of the app never talks to it directly.
 *
 * Rules from the client's own notes (a device in the store already uses the same API and token):
 * - ONLY the Customers endpoints are used. No orders, receipts or products.
 * - Customers are never deleted through the API (their store credit would be lost).
 * - One phone number is one POS customer: look up by the last 10 digits of the phone before creating.
 * - Update = the same POST /customers with the customer's id in the body.
 *
 * Without SALESPLAY_TOKEN in the server's environment nothing here makes a request (posConnected() is false).
 */

import { currentWorkspace } from "./workspace-context";

const BASE = () => (process.env.SALESPLAY_BASE_URL ?? "https://api.salesplaypos.com/v1.0").replace(/\/+$/, "");
const token = () => (process.env.SALESPLAY_TOKEN ?? "").trim();
const AGENT = () => process.env.SALESPLAY_USER_AGENT?.trim() || "CustomOrderManager/1.0";

const TIMEOUT_MS = 15_000;
const PAGE = 100;
const MAX_PAGES = 150; // 15,000 customers; past that the search gives up instead of running for minutes

/** Is the POS switched on (a token is set on the server)? */
// The key belongs to the main workspace's shop: another workspace never talks to that POS.
export const posConnected = (): boolean => token() !== "" && currentWorkspace() === "";

/** Something the POS refused or that could not be reached; the message is plain enough to show the office. */
export class PosError extends Error {}

async function call(method: "GET" | "POST", path: string, body?: unknown): Promise<unknown> {
  if (!posConnected()) throw new PosError("The POS is not connected.");
  let res: Response;
  try {
    res = await fetch(`${BASE()}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", "User-Agent": AGENT() },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new PosError("The POS could not be reached.");
  }
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // an empty or non-JSON reply: judged by its status below
  }
  const errors = (json as { errors?: { code?: string; details?: string } } | null)?.errors;
  if (res.status === 401 || errors?.code === "UNAUTHORIZED") throw new PosError("The POS did not accept the key.");
  if (res.status === 429) throw new PosError("The POS is busy. Try again in a few minutes.");
  if (!res.ok || errors) throw new PosError(`The POS refused it${errors?.details ? `: ${String(errors.details).slice(0, 160)}` : ` (${res.status})`}.`);
  return json;
}

/** A customer as the POS gives it (only what we use). The phone comes back as `phone` or `phone_number`. */
export type PosCustomer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  postalCode: string;
  countryCode: string;
  customerCode: string;
  description: string;
  points: string; // store credit, read only
};

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const fromPos = (c: Record<string, unknown>): PosCustomer => ({
  id: s(c.id),
  name: s(c.name),
  email: s(c.email),
  phone: s(c.phone ?? c.phone_number),
  address: s(c.address),
  city: s(c.city),
  region: s(c.region),
  postalCode: s(c.postal_code),
  countryCode: s(c.country_code),
  customerCode: s(c.customer_code),
  description: s(c.description),
  points: s(c.total_points),
});

/** The last ten digits of a phone number: how a customer is matched ("+1 (713) 542-5319" and "7135425319" are one). */
export const last10 = (phone: string): string => phone.replace(/\D/g, "").slice(-10);

/**
 * The POS customer with this phone number, or null. There is no search by phone, so the list is read page by page
 * until the number is found, the pages end, or the cursor repeats.
 */
export async function findPosCustomer(phone: string): Promise<PosCustomer | null> {
  const want = last10(phone);
  if (want.length !== 10) return null;
  let cursor = "";
  const seen = new Set<string>();
  for (let page = 0; page < MAX_PAGES; page++) {
    const reply = (await call("GET", `/customers?limit=${PAGE}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`)) as { customers?: Record<string, unknown>[]; cursor?: string } | null;
    for (const raw of reply?.customers ?? []) {
      const c = fromPos(raw);
      if (c.id && last10(c.phone) === want) return c;
    }
    const next = s(reply?.cursor);
    if (!next || seen.has(next) || (reply?.customers ?? []).length === 0) return null;
    seen.add(next);
    cursor = next;
  }
  throw new PosError("The POS has too many customers to search.");
}

export type PosCustomerInput = {
  id?: string; // given = update that customer; left out = create
  firstName: string;
  lastName: string;
  phone: string; // "+1" and ten digits
  email?: string;
  countryCode?: string;
  description?: string;
  address?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  customerCode?: string;
};

/** Creates a POS customer, or updates the one whose id is given. Empty values are left out of what is sent. */
export async function savePosCustomer(c: PosCustomerInput): Promise<void> {
  // a customer with no name is "Circle Member": the store's own device reads that as "no name given"
  const body: Record<string, string> = { first_name: c.firstName || "Circle", phone: c.phone, country_code: c.countryCode || "US" };
  const optional: [string, string | undefined][] = [
    ["id", c.id],
    ["last_name", c.lastName || (c.firstName ? "" : "Member")],
    ["email", c.email],
    ["description", c.description],
    ["address", c.address],
    ["city", c.city],
    ["region", c.region],
    ["postal_code", c.postalCode],
    ["customer_code", c.customerCode],
  ];
  for (const [k, v] of optional) if (v) body[k] = v;
  await call("POST", "/customers", body);
}
