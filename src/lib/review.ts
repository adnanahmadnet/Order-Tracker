import { createHash } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { contracts, orders } from "@/db/schema";
import { buildContract, contractTemplate } from "./contract";
import { visibleContract, type ContractData, type ContractTemplate } from "./contract-template";
import { getOrder } from "./orders";
import { newToken } from "./pin";
import { getSetting, setSetting } from "./settings";
import { randomKey, save } from "./storage";

/**
 * The review page: the counter tablet's second page, where the customer reads the contract of one customer (order)
 * and signs it with a finger. What was signed is kept as a frozen copy with the signature.
 */

const TOKEN_KEY = "review_token";
const CHOSEN_KEY = "review_order_id";

/** The secret part of the review page's address (`/review/<token>`); made the first time it is asked for. */
export function reviewToken(): string {
  const saved = getSetting(TOKEN_KEY);
  if (saved) return saved;
  const fresh = newToken();
  setSetting(TOKEN_KEY, fresh);
  return fresh;
}

/** A new address for the review page; the old one stops working. */
export function newReviewLink(): string {
  const fresh = newToken();
  setSetting(TOKEN_KEY, fresh);
  return fresh;
}

export const isReviewToken = (token: string): boolean => !!token && token === getSetting(TOKEN_KEY);

/** A customer whose contract can be shown and signed: it exists and is not cancelled or archived. */
function showable(orderId: number) {
  const o = getOrder(orderId);
  return o && o.status !== "cancelled" && o.status !== "archived" ? o : null;
}

/** The office puts one customer on the review page (null = back to the latest draft). False when it cannot be shown. */
export function setReviewOrder(orderId: number | null): boolean {
  if (orderId === null) {
    setSetting(CHOSEN_KEY, "");
    return true;
  }
  if (!showable(orderId)) return false;
  setSetting(CHOSEN_KEY, String(orderId));
  return true;
}

/**
 * Whose contract the review page shows: the customer the office chose; without a choice, the draft saved last.
 * Null when there is neither.
 */
export function reviewTarget(): { orderId: number; chosen: boolean } | null {
  const chosen = Number(getSetting(CHOSEN_KEY)) || 0;
  if (chosen && showable(chosen)) return { orderId: chosen, chosen: true };
  const draft = db
    .select({ id: orders.id })
    .from(orders)
    .where(and(isNull(orders.sentAt), eq(orders.status, "active")))
    .orderBy(desc(orders.updatedAt), desc(orders.id))
    .get();
  return draft ? { orderId: draft.id, chosen: false } : null;
}

/** A fingerprint of a contract as the customer sees it: the same visible words and pictures always give the same one. */
export const contractHash = (template: ContractTemplate, data: ContractData): string =>
  createHash("sha256").update(JSON.stringify(visibleContract(template, data))).digest("hex");

export type SignedContract = { id: number; orderId: number; template: ContractTemplate; data: ContractData; hash: string; signatureKey: string; signedAt: Date };

const asSigned = (row: typeof contracts.$inferSelect): SignedContract => ({
  id: row.id,
  orderId: row.orderId,
  template: row.snapshot.template as ContractTemplate,
  data: row.snapshot.data as ContractData,
  hash: row.hash,
  signatureKey: row.signatureKey,
  signedAt: row.signedAt,
});

export function getContract(id: number): SignedContract | null {
  const row = db.select().from(contracts).where(eq(contracts.id, id)).get();
  return row ? asSigned(row) : null;
}

/** Every contract signed for a customer, newest first. */
export function listContracts(orderId: number): SignedContract[] {
  return db.select().from(contracts).where(eq(contracts.orderId, orderId)).orderBy(desc(contracts.id)).all().map(asSigned);
}

export type ContractStatus = "none" | "signed" | "changed";

/**
 * Where a customer's contract stands: never signed; signed and still the same; or signed, but the customer's details
 * or the template changed since (so what is on file is no longer what the contract says today).
 */
export function contractState(orderId: number): { status: ContractStatus; latest: SignedContract | null; currentHash: string | null } {
  const latest = listContracts(orderId)[0] ?? null;
  const data = buildContract(orderId);
  const currentHash = data ? contractHash(contractTemplate(), data) : null;
  return { status: !latest ? "none" : latest.hash === currentHash ? "signed" : "changed", latest, currentHash };
}

/** What the review page draws now, or null when there is nothing to sign (nobody to show, or already signed as it is). */
export function currentReview(): { orderId: number; template: ContractTemplate; data: ContractData; hash: string } | null {
  const target = reviewTarget();
  if (!target) return null;
  const data = buildContract(target.orderId);
  if (!data) return null;
  const template = contractTemplate();
  const hash = contractHash(template, data);
  if (listContracts(target.orderId)[0]?.hash === hash) return null; // signed, nothing changed since
  return { orderId: target.orderId, template, data, hash };
}

const MAX_SIGNATURE_BYTES = 600 * 1024;

/** The signature drawn on the tablet (a PNG data address) as a clean PNG file, or null when it is not a usable picture. */
async function signaturePng(dataUrl: string): Promise<Buffer | null> {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return null;
  const raw = Buffer.from(m[1], "base64");
  if (raw.length === 0 || raw.length > MAX_SIGNATURE_BYTES) return null;
  try {
    // drawn again on white and no bigger than 1200 px: whatever was sent, what is kept is a plain picture
    return await sharp(raw).resize({ width: 1200, height: 600, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).png().toBuffer();
  } catch {
    return null;
  }
}

export type SignResult = { ok: true; id: number } | { ok: false; reason: "changed" | "no-signature" };

/**
 * The customer pressed Confirm. It is kept only if what they read is still what the review page shows (same customer,
 * same details: the hash), so nobody signs a page that changed under their finger.
 */
export async function signContract(orderId: number, hash: string, signature: string): Promise<SignResult> {
  const now = currentReview();
  if (!now || now.orderId !== orderId || now.hash !== hash) return { ok: false, reason: "changed" };
  const png = await signaturePng(signature);
  if (!png) return { ok: false, reason: "no-signature" };
  const key = randomKey(`orders/${orderId}`, "png");
  await save(key, png);
  const id = db
    .insert(contracts)
    .values({ orderId, snapshot: { template: now.template, data: now.data }, hash, signatureKey: key })
    .returning({ id: contracts.id })
    .get().id;
  // the office's choice is used up: the review page goes back to the latest draft
  if (Number(getSetting(CHOSEN_KEY)) === orderId) setSetting(CHOSEN_KEY, "");
  return { ok: true, id };
}

/** May the review page show this picture? Only a reference picture of the customer it is showing right now. */
export function reviewPhotoAllowed(photo: { orderId: number; type: string }): boolean {
  const target = reviewTarget();
  return !!target && photo.orderId === target.orderId && photo.type === "reference";
}

// ------------------------------------------------------------------ the office's record of contracts

export type ContractRecord = {
  orderId: number;
  orderNumber: number;
  createdAt: Date;
  customerName: string;
  draft: boolean; // not sent to a master yet
  closed: boolean; // cancelled or archived: it cannot be put on the review page
  status: ContractStatus; // none = waiting for a signature
  latest: SignedContract | null;
  earlier: SignedContract[]; // signed before the latest one (kept for good), newest first
  showing: boolean; // on the review page right now
  when: Date; // signed time, or the last save of one still waiting: the list is sorted by it
};

/**
 * Every customer with a contract to speak of: the ones that signed (whatever became of the customer since), and the
 * drafts still waiting for a signature. Newest first.
 */
export function contractRecords(): ContractRecord[] {
  const signedIds = db.selectDistinct({ id: contracts.orderId }).from(contracts).all().map((r) => r.id);
  const draftIds = db.select({ id: orders.id }).from(orders).where(and(isNull(orders.sentAt), eq(orders.status, "active"))).all().map((r) => r.id);
  const target = reviewTarget();
  const out: ContractRecord[] = [];
  for (const id of new Set([...signedIds, ...draftIds])) {
    const o = getOrder(id);
    if (!o) continue;
    const { status, latest } = contractState(id);
    out.push({
      orderId: id,
      orderNumber: o.orderNumber,
      createdAt: o.createdAt,
      customerName: o.customerName,
      draft: !o.sentAt,
      closed: o.status === "cancelled" || o.status === "archived",
      status,
      latest,
      earlier: listContracts(id).slice(1),
      showing: status !== "signed" && target?.orderId === id,
      when: latest?.signedAt ?? o.updatedAt,
    });
  }
  return out.sort((a, b) => b.when.getTime() - a.when.getTime() || b.orderId - a.orderId);
}

/** For a list of customers: the contract status of each one that has signed at least once (the others are left out). */
export function signedStates(orderIds: number[]): Map<number, "signed" | "changed"> {
  const wanted = new Set(orderIds);
  const out = new Map<number, "signed" | "changed">();
  for (const { id } of db.selectDistinct({ id: contracts.orderId }).from(contracts).all()) {
    if (!wanted.has(id)) continue;
    const s = contractState(id).status;
    if (s !== "none") out.set(id, s);
  }
  return out;
}
