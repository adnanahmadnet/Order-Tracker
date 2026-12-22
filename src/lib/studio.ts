import { timingSafeEqual } from "node:crypto";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { deskCustomers, studioConsultations, studioPhotos } from "@/db/schema";
import { usPhone } from "./desk";
import { newToken } from "./pin";
import { getSetting, setSetting } from "./settings";
import { MAX_UPLOAD_BYTES, processImage, randomKey, remove, save } from "./storage";

/**
 * The studio link: the shop's studio app (another program, on a small computer in the shop) sends us a customer's
 * consultation: who they are, what they and the consultant chose, the visit notes and the reference photos.
 *
 * Two ways in, both end on a front desk sign-in found by phone number (one phone number is one person):
 *  - the studio app SENDS the consultation to /api/studio/consultation with the secret key (everything, photos too);
 *  - the studio's iPad OPENS /admin/front-desk?name=..&phone=.. (only what fits in an address).
 * Office only: nothing here reaches a master.
 */

const KEY = "studio_key";

/** The secret the studio app sends with every request; made the first time it is asked for. */
export function studioKey(): string {
  const saved = getSetting(KEY);
  if (saved) return saved;
  const fresh = newToken();
  setSetting(KEY, fresh);
  return fresh;
}

/** A new key; the old one stops working at once. */
export function newStudioKey(): string {
  const fresh = newToken();
  setSetting(KEY, fresh);
  return fresh;
}

/** Is this the key? (No key was ever made = nobody is let in.) */
export function isStudioKey(given: string | null | undefined): boolean {
  const saved = getSetting(KEY);
  if (!saved || !given) return false;
  const a = Buffer.from(given.trim());
  const b = Buffer.from(saved);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The key out of a request: "Authorization: Bearer <key>" or "X-Studio-Key: <key>". */
export function keyOf(req: Request): string {
  const auth = req.headers.get("authorization") ?? "";
  return auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : (req.headers.get("x-studio-key") ?? "").trim();
}

/** Shown as "what the customer agreed to" when the studio does not send the sentence itself. */
export const STUDIO_CONSENT_TEXT = "Asked in the studio app.";

export const STUDIO_PHOTOS_MAX = 20; // per consultation
const LIST_MAX = 20;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const tidy = (v: unknown, max: number) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);

/** A list of short words ("Groom", "Ivory"): from a list, or from one text with commas. Each once. */
function words(raw: unknown): string[] {
  const parts = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(",") : [];
  const out: string[] = [];
  for (const p of parts) {
    const w = tidy(p, 60);
    if (w && !out.some((o) => o.toLowerCase() === w.toLowerCase())) out.push(w);
    if (out.length >= LIST_MAX) break;
  }
  return out;
}

/** "yes" in the ways a program may write it; undefined when it was not sent at all. */
function yesNo(raw: unknown): boolean | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  if (typeof raw === "boolean") return raw;
  return ["1", "true", "yes", "y", "on", "ok"].includes(String(raw).trim().toLowerCase());
}

/** First and last name out of one full name: the first word, and the rest. */
export function splitName(full: string): { firstName: string; lastName: string } {
  const [first = "", ...rest] = tidy(full, 120).split(" ");
  return { firstName: first.slice(0, 60), lastName: rest.join(" ").slice(0, 60) };
}

export type StudioInput = {
  externalId: string; // "" = none sent: one is made from the phone, reference and visit
  firstName: string;
  lastName: string;
  phone: string; // +1 and ten digits
  consent?: boolean; // undefined = the studio did not say
  consentText: string;
  ref: string;
  dept: string;
  visit: number;
  consultant: string;
  eventDate: string;
  deadline: string;
  eventRole: string[];
  silhouette: string[];
  palette: string[];
  craft: string[];
  notes: string;
};

/**
 * What the studio sent, made safe; or the reason it is refused. Both spellings of a name are taken
 * (event_date / eventDate), so the studio's developer does not have to match ours exactly.
 */
export function cleanStudio(raw: unknown): { value: StudioInput } | { error: string } {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pick = (...names: string[]) => names.map((n) => r[n]).find((v) => v !== undefined && v !== null);
  const fullName = tidy(pick("name", "full_name", "fullName"), 120);
  const given = { firstName: tidy(pick("first_name", "firstName"), 60), lastName: tidy(pick("last_name", "lastName"), 60) };
  const name = given.firstName ? given : splitName(fullName);
  if (!name.firstName) return { error: "name is missing." };
  const phone = usPhone(pick("phone", "mobile", "phone_number", "phoneNumber"));
  if (!phone) return { error: "phone must be a 10-digit US number." };
  const eventDate = tidy(pick("event_date", "eventDate"), 10);
  if (eventDate && !DATE.test(eventDate)) return { error: "event_date must be YYYY-MM-DD." };
  const dept = tidy(pick("dept", "department"), 10).toLowerCase();
  const visit = Math.max(1, Math.min(999, parseInt(String(pick("visit", "visit_number", "visitNumber") ?? "1"), 10) || 1));
  return {
    value: {
      externalId: tidy(pick("id", "consultation_id", "consultationId"), 120),
      ...name,
      phone,
      consent: yesNo(pick("consent", "ok_to_contact", "okToContact")),
      consentText: tidy(pick("consent_text", "consentText"), 400),
      ref: tidy(pick("ref", "reference"), 60),
      dept: dept === "men" || dept === "women" ? dept : "",
      visit,
      consultant: tidy(pick("consultant"), 60),
      eventDate,
      deadline: tidy(pick("order_deadline", "orderDeadline", "deadline"), 60),
      eventRole: words(pick("event_role", "eventRole")),
      silhouette: words(pick("silhouette")),
      palette: words(pick("color_palette", "colorPalette", "colour_palette", "palette")),
      craft: words(pick("craftsmanship", "craft")),
      notes: String(pick("notes", "visit_notes", "visitNotes") ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 4000),
    },
  };
}

/**
 * The front desk sign-in of this phone number: the one we have (newest), or a new one. A person we already have
 * keeps the name the office may have corrected; the permission to contact is the customer's own answer, so a new
 * answer from the studio replaces the old one.
 */
export function deskFromStudio(v: Pick<StudioInput, "firstName" | "lastName" | "phone" | "consent" | "consentText">): { id: number; created: boolean } {
  const have = db.select().from(deskCustomers).where(eq(deskCustomers.phone, v.phone)).orderBy(desc(deskCustomers.id)).get();
  const consentText = v.consentText || STUDIO_CONSENT_TEXT;
  if (have) {
    if (v.consent !== undefined) db.update(deskCustomers).set({ consent: v.consent, consentText }).where(eq(deskCustomers.id, have.id)).run();
    return { id: have.id, created: false };
  }
  const id = db
    .insert(deskCustomers)
    .values({ firstName: v.firstName, lastName: v.lastName, phone: v.phone, consent: v.consent ?? false, consentText: v.consent === undefined ? "Not asked: came from the studio app." : consentText })
    .returning({ id: deskCustomers.id })
    .get().id;
  return { id, created: true };
}

/** The id a consultation gets when the studio sent none, or when it came in the address of the iPad. */
const linkId = (v: Pick<StudioInput, "phone" | "ref" | "visit">) => `link:${v.phone}:${v.ref}:${v.visit}`;

/**
 * Saves a consultation for a sign-in: a second send with the same id changes the same one. One that first came in
 * the iPad's address (same person, reference and visit) is taken over, so a visit is never there twice.
 * `partial` (the iPad's address) only fills what it has and never empties what the full send gave.
 */
export function saveConsultation(deskCustomerId: number, v: StudioInput, opts: { partial?: boolean } = {}): { id: number; created: boolean } {
  const externalId = v.externalId || linkId(v);
  const one = (id: string) => db.select().from(studioConsultations).where(eq(studioConsultations.externalId, id)).get();
  const row =
    one(externalId) ??
    one(linkId(v)) ?? // it came in the iPad's address first: the full send takes that one over
    (opts.partial ? db.select().from(studioConsultations).where(eq(studioConsultations.deskCustomerId, deskCustomerId)).all().find((c) => c.visit === v.visit && c.ref === v.ref) : undefined); // the full send came first
  const full = { ref: v.ref, dept: v.dept, visit: v.visit, consultant: v.consultant, eventDate: v.eventDate, deadline: v.deadline, eventRole: v.eventRole, silhouette: v.silhouette, palette: v.palette, craft: v.craft, notes: v.notes };
  if (row) {
    const set = opts.partial ? { ref: v.ref || row.ref, dept: v.dept || row.dept, eventDate: v.eventDate || row.eventDate } : { ...full, deskCustomerId, externalId };
    db.update(studioConsultations).set({ ...set, updatedAt: new Date() }).where(eq(studioConsultations.id, row.id)).run();
    return { id: row.id, created: false };
  }
  const id = db.insert(studioConsultations).values({ deskCustomerId, externalId, ...full }).returning({ id: studioConsultations.id }).get().id;
  return { id, created: true };
}

/** A consultation by the studio's own id, or by ours (the number we answered with). */
export function findConsultation(idOrExternal: string) {
  const byExternal = db.select().from(studioConsultations).where(eq(studioConsultations.externalId, idOrExternal)).get();
  if (byExternal) return byExternal;
  const n = Number(idOrExternal);
  return Number.isInteger(n) && n > 0 ? db.select().from(studioConsultations).where(eq(studioConsultations.id, n)).get() : undefined;
}

/** Stores reference photos of a consultation (re-encoded like the office's own pictures). A bad file is skipped. */
export async function addStudioPhotos(consultationId: number, files: File[]): Promise<{ saved: number; skipped: number }> {
  let saved = 0;
  let skipped = 0;
  let have = db.select({ id: studioPhotos.id }).from(studioPhotos).where(eq(studioPhotos.consultationId, consultationId)).all().length;
  for (const file of files) {
    if (file.size === 0) continue;
    const out = have < STUDIO_PHOTOS_MAX && file.size <= MAX_UPLOAD_BYTES ? await processImage(Buffer.from(await file.arrayBuffer()), "sharp") : null;
    if (!out) {
      skipped++;
      continue;
    }
    const fileKey = randomKey(`studio/${consultationId}`, "webp");
    const thumbKey = randomKey(`studio/${consultationId}`, "webp");
    await save(fileKey, out.image);
    await save(thumbKey, out.thumb);
    db.insert(studioPhotos).values({ consultationId, fileKey, thumbKey, bytes: out.image.length }).run();
    saved++;
    have++;
  }
  return { saved, skipped };
}

export function studioPhoto(id: number) {
  return db.select().from(studioPhotos).where(eq(studioPhotos.id, id)).get();
}

export type Consultation = typeof studioConsultations.$inferSelect & { photoIds: number[] };

/** The consultations of these sign-ins, newest visit first, each with its photos. */
export function consultationsOf(deskCustomerIds: number[]): Consultation[] {
  if (deskCustomerIds.length === 0) return [];
  const rows = db.select().from(studioConsultations).where(inArray(studioConsultations.deskCustomerId, deskCustomerIds)).orderBy(desc(studioConsultations.visit), desc(studioConsultations.id)).all();
  if (rows.length === 0) return [];
  const photos = db.select({ id: studioPhotos.id, consultationId: studioPhotos.consultationId }).from(studioPhotos).where(inArray(studioPhotos.consultationId, rows.map((r) => r.id))).orderBy(studioPhotos.id).all();
  return rows.map((r) => ({ ...r, photoIds: photos.filter((p) => p.consultationId === r.id).map((p) => p.id) }));
}

/** The event date the studio gave for this person (the newest visit that has one), for a customer started from them. */
export function studioEventDate(deskCustomerId: number): string {
  return consultationsOf([deskCustomerId]).find((c) => c.eventDate)?.eventDate ?? "";
}

/** When the studio last sent anything, for the Settings page. */
export function lastStudioAt(): Date | null {
  return db.select({ at: studioConsultations.updatedAt }).from(studioConsultations).orderBy(desc(studioConsultations.updatedAt)).get()?.at ?? null;
}

/** With a sign-in that is deleted, its consultations and their photos go too. */
export function deleteConsultationsOf(deskCustomerId: number): void {
  const rows = db.select({ id: studioConsultations.id }).from(studioConsultations).where(eq(studioConsultations.deskCustomerId, deskCustomerId)).all();
  for (const r of rows) {
    const photos = db.select().from(studioPhotos).where(eq(studioPhotos.consultationId, r.id)).all();
    db.delete(studioPhotos).where(eq(studioPhotos.consultationId, r.id)).run();
    for (const p of photos) {
      void remove(p.fileKey).catch(() => {});
      void remove(p.thumbKey).catch(() => {});
    }
  }
  db.delete(studioConsultations).where(eq(studioConsultations.deskCustomerId, deskCustomerId)).run();
}

/**
 * The studio's iPad opened Front desk with the customer in the address (?name=&phone=&event_date=&dept=&visit=&ref=).
 * Finds or makes the sign-in and notes the visit. Returns the sign-in to open, or why not.
 */
export function studioArrival(params: Record<string, string | undefined>): { deskId: number; created: boolean } | { error: string } {
  const res = cleanStudio(params);
  if ("error" in res) return res;
  const desk = deskFromStudio(res.value);
  saveConsultation(desk.id, res.value, { partial: true });
  return { deskId: desk.id, created: desk.created };
}
