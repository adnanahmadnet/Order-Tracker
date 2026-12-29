import { and, asc, desc, eq, gte, inArray, lt, max } from "drizzle-orm";
import { db } from "@/db";
import { contracts, deskCustomers, masters, orderFiles, orderItems, orderVideos, orders, photos, shipments, studioConsultations, studioPhotos } from "@/db/schema";
import { deleteDeskCustomer, deskName } from "./desk";
import { deleteDraft } from "./orders";
import { get, randomKey, remove, save } from "./storage";
import { currentWorkspace } from "./workspace-context";
import { inWorkspace, workspaceExists } from "./workspaces";

// Moving a Front desk person to another workspace (29 Dec 2026): the sign-in, what the studio sent about them (with
// its photos) and their customers that were never sent to a master and have no items (so the body measurements go
// along). It is a copy into the other workspace's database and uploads folder, then a delete here. A customer with
// items, or one a master has seen, belongs to this workspace's items and masters and cannot be moved.
// When the other workspace already has the phone number (a returning person who was moved before), nothing is refused:
// the visits and customers are added to the card that is there ("merged"), and that card keeps its own name and email.

export type MoveError =
  | "same" // already in that workspace
  | "unknown" // no such workspace
  | "not-found" // no such person here
  | "busy" // a customer of theirs has items or was sent to a master
  | "phone" // one of their studio visits is already there, on another person's card
  | "master" // a customer goes along, and that workspace has no master yet to stand in
  | "failed" // nothing was changed
  | "partial"; // copied there, but the copy here could not be removed
export type MoveResult = { ok: true; deskId: number; name: string; merged: boolean } | { ok: false; error: MoveError };

/** The sign-ins among these that cannot be moved: a customer started from them has items, was sent, or is closed. */
export function unmovableDesk(ids: number[]): Set<number> {
  if (ids.length === 0) return new Set();
  const linked = db.select({ id: orders.id, deskCustomerId: orders.deskCustomerId, status: orders.status, sentAt: orders.sentAt }).from(orders).where(inArray(orders.deskCustomerId, ids)).all();
  if (linked.length === 0) return new Set();
  const orderIds = linked.map((o) => o.id);
  const withItems = new Set(db.select({ orderId: orderItems.orderId }).from(orderItems).where(inArray(orderItems.orderId, orderIds)).all().map((r) => r.orderId));
  const withShipment = new Set(db.select({ orderId: shipments.orderId }).from(shipments).where(inArray(shipments.orderId, orderIds)).all().map((r) => r.orderId));
  const stuck = linked.filter((o) => o.status !== "active" || o.sentAt || withItems.has(o.id) || withShipment.has(o.id));
  return new Set(stuck.map((o) => o.deskCustomerId as number));
}

const extOf = (key: string) => key.split(".").pop() || "bin";

/**
 * Moves one Front desk person from the workspace of this request to workspace `to`. The masters chosen on a draft do
 * not exist there, so a moved customer has no master until the office picks one; it gets a new customer number.
 */
export async function moveDeskCustomer(id: number, to: string): Promise<MoveResult> {
  const from = currentWorkspace();
  if (!workspaceExists(to)) return { ok: false, error: "unknown" };
  if (to === from) return { ok: false, error: "same" };
  const person = db.select().from(deskCustomers).where(eq(deskCustomers.id, id)).get();
  if (!person) return { ok: false, error: "not-found" };
  if (unmovableDesk([id]).has(id)) return { ok: false, error: "busy" };

  const drafts = db.select().from(orders).where(eq(orders.deskCustomerId, id)).orderBy(orders.id).all();
  const draftIds = drafts.map((o) => o.id);
  const visits = db.select().from(studioConsultations).where(eq(studioConsultations.deskCustomerId, id)).orderBy(studioConsultations.id).all();

  // what must be true over there before anything is written
  const there = inWorkspace(to, () => ({
    // the card this person already has there (the newest with the phone number, as the studio link finds it)
    card: person.phone ? (db.select({ id: deskCustomers.id }).from(deskCustomers).where(eq(deskCustomers.phone, person.phone)).orderBy(desc(deskCustomers.id)).get()?.id ?? 0) : 0,
    standIn: db.select({ id: masters.id }).from(masters).orderBy(asc(masters.id)).get()?.id ?? 0,
    // visits the studio sent before under the same id: the new send changes them, as a second send always does
    visits: visits.length ? db.select({ id: studioConsultations.id, externalId: studioConsultations.externalId, deskCustomerId: studioConsultations.deskCustomerId }).from(studioConsultations).where(inArray(studioConsultations.externalId, visits.map((v) => v.externalId))).all() : [],
  }));
  if (there.visits.some((v) => v.deskCustomerId !== there.card)) return { ok: false, error: "phone" };
  if (drafts.length > 0 && !there.standIn) return { ok: false, error: "master" };

  const visitPhotos = visits.length ? db.select().from(studioPhotos).where(inArray(studioPhotos.consultationId, visits.map((v) => v.id))).orderBy(studioPhotos.id).all() : [];
  const pictures = draftIds.length ? db.select().from(photos).where(inArray(photos.orderId, draftIds)).orderBy(photos.id).all() : [];
  const files = draftIds.length ? db.select().from(orderFiles).where(inArray(orderFiles.orderId, draftIds)).orderBy(orderFiles.id).all() : [];
  const videos = draftIds.length ? db.select().from(orderVideos).where(inArray(orderVideos.orderId, draftIds)).orderBy(orderVideos.id).all() : [];
  const signed = draftIds.length ? db.select().from(contracts).where(inArray(contracts.orderId, draftIds)).orderBy(contracts.id).all() : [];

  // the files first, under new names in the other uploads folder: a row is only written for a file that is there
  const made: string[] = [];
  const copy = async (key: string): Promise<string | null> => {
    const data = await get(key);
    if (!data) return null;
    const fresh = randomKey("moved", extOf(key));
    await inWorkspace(to, () => save(fresh, data));
    made.push(fresh);
    return fresh;
  };
  const cleanUp = () => inWorkspace(to, async () => void (await Promise.all(made.map((k) => remove(k).catch(() => {})))));

  let newDeskId = 0;
  try {
    const key = new Map<string, string | null>();
    const all = [...visitPhotos.flatMap((p) => [p.fileKey, p.thumbKey]), ...pictures.flatMap((p) => [p.fileKey, p.thumbKey]), ...files.map((f) => f.fileKey), ...videos.map((v) => v.fileKey), ...signed.map((c) => c.signatureKey)];
    for (const k of all) if (!key.has(k)) key.set(k, await copy(k));
    const has = (k: string) => key.get(k) ?? null;

    newDeskId = inWorkspace(to, () =>
      db.transaction((tx) => {
        const { id: oldDesk, ...personCols } = person;
        void oldDesk;
        const deskId = there.card || tx.insert(deskCustomers).values(personCols).returning({ id: deskCustomers.id }).get().id;
        for (const v of visits) {
          const { id: oldVisit, createdAt: firstSent, ...cols } = v;
          const same = there.visits.find((x) => x.externalId === v.externalId)?.id;
          if (same) tx.update(studioConsultations).set({ ...cols, deskCustomerId: deskId, updatedAt: new Date() }).where(eq(studioConsultations.id, same)).run();
          const visitId = same ?? tx.insert(studioConsultations).values({ ...cols, createdAt: firstSent, deskCustomerId: deskId }).returning({ id: studioConsultations.id }).get().id;
          for (const p of visitPhotos.filter((x) => x.consultationId === oldVisit)) {
            const fileKey = has(p.fileKey);
            const thumbKey = has(p.thumbKey);
            if (fileKey && thumbKey) tx.insert(studioPhotos).values({ consultationId: visitId, fileKey, thumbKey, bytes: p.bytes, createdAt: p.createdAt }).run();
          }
        }
        for (const o of drafts) {
          const { id: oldOrder, ...cols } = o;
          // the customer number of that workspace, counted in the year the customer was made
          const year = o.createdAt.getFullYear();
          const n = tx.select({ n: max(orders.orderNumber) }).from(orders).where(and(gte(orders.createdAt, new Date(year, 0, 1)), lt(orders.createdAt, new Date(year + 1, 0, 1)))).get()?.n;
          const p = tx.select({ p: max(orders.priorityPosition) }).from(orders).get()?.p;
          const orderId = tx
            .insert(orders)
            .values({ ...cols, orderNumber: (n ?? 0) + 1, priorityPosition: (p ?? 0) + 1, masterId: there.standIn, deskCustomerId: deskId, confirmedAt: null, confirmedBy: null })
            .returning({ id: orders.id })
            .get().id;
          for (const x of pictures.filter((r) => r.orderId === oldOrder)) {
            const fileKey = has(x.fileKey);
            const thumbKey = has(x.thumbKey);
            if (!fileKey || !thumbKey) continue;
            const { id: oldPhoto, ...rest } = x;
            void oldPhoto;
            tx.insert(photos).values({ ...rest, orderId, itemId: null, fromDesignId: null, fileKey, thumbKey }).run();
          }
          for (const x of files.filter((r) => r.orderId === oldOrder)) {
            const fileKey = has(x.fileKey);
            if (fileKey) tx.insert(orderFiles).values({ orderId, name: x.name, fileKey, bytes: x.bytes, uploadedAt: x.uploadedAt }).run();
          }
          for (const x of videos.filter((r) => r.orderId === oldOrder)) {
            const fileKey = has(x.fileKey);
            if (fileKey) tx.insert(orderVideos).values({ orderId, name: x.name, fileKey, bytes: x.bytes, mime: x.mime, uploadedAt: x.uploadedAt }).run();
          }
          for (const x of signed.filter((r) => r.orderId === oldOrder)) {
            // a signed copy is kept even when its signature picture is missing here
            tx.insert(contracts).values({ orderId, snapshot: x.snapshot, hash: x.hash, signatureKey: has(x.signatureKey) ?? randomKey("moved", "png"), signedAt: x.signedAt }).run();
          }
        }
        return deskId;
      }),
    );
  } catch {
    await cleanUp();
    return { ok: false, error: "failed" };
  }

  // it is over there now: take it away here (customers first, the sign-in is kept while one points at it)
  let gone = true;
  for (const o of drafts) gone = (await deleteDraft(o.id)) && gone;
  gone = gone && deleteDeskCustomer(id) === "deleted";
  if (!gone) return { ok: false, error: "partial" };
  return { ok: true, deskId: newDeskId, name: deskName(person), merged: there.card > 0 };
}
