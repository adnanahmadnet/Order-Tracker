"use server";

import { requireAdmin } from "@/lib/admin-auth";
import { cleanMasterIds } from "@/lib/assign";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { pretranslateOrder } from "@/lib/pretranslate";
import { addNotePictures, removeItemPicture, removeNotePicture } from "@/lib/order-notes";
import { addOrderPdf, chosenPdfs, listOrderFiles, pdfProblem, removeOrderFile } from "@/lib/order-files";
import { addOrderVideo, chosenVideos, removeOrderVideo, videoProblem } from "@/lib/order-videos";
import { checkDesignNumbers,
  addItem,
  createOrder,
  deleteDraft,
  getOrder,
  listItems,
  moveItem,
  moveOrder,
  removeItem,
  reopenOrder,
  sendOrder,
  setAllowOutOfSequence,
  setStatus,
  unarchiveOrder,
  updateOrder,
  type OrderInput,
} from "@/lib/orders";
import { remakeItems } from "@/lib/remake";
import { takeBackItem } from "@/lib/shipping";
import { cleanValues, itemLabel, missingFields, noteKey, type NewItem } from "@/lib/items";
import { templateForItem } from "@/lib/templates";
import { addReferencePhoto, completeStage, reviewPhoto } from "@/lib/stages";
import { undoStage } from "@/lib/undo-step";
import { storeUpload } from "@/lib/photo-upload";
import { attachDesign } from "@/lib/designs";
import { getDeskCustomer, officePhone } from "@/lib/desk";
import { bodyFromForm } from "@/lib/body-measure";
import { deskDraftId, resetBodyConfig, saveBodyConfig, saveOrderBody } from "@/lib/body-measure-settings";
import { syncDeskCustomerSoon } from "@/lib/pos-sync";
import { cleanOrderForm, ORDER_FORM_FIELDS } from "@/lib/contract-template";
import { addStageNote, setInstruction } from "@/lib/history";
import { refreshItemFromCategory } from "@/lib/item-sync";
import { itemRules, saveItemRules } from "@/lib/item-rules";
import { lengthProblems, type CheckItem } from "@/lib/measure-check";
import { kindOfItem, neverCompared } from "@/lib/templates";
import { studioEventDate } from "@/lib/studio";
import { lengthConfig, resetLengthConfig, saveLengthConfig } from "@/lib/length-rules";
import type { EditorState } from "@/lib/editor-state";
import { createMaster, deleteMaster, reissueLink, setActive, setPin, updateMaster } from "@/lib/masters";
import { saveColourRules } from "@/lib/colour-rules";
import { savePictureSizes } from "@/lib/picture-size-settings";
import { saveTickWait } from "@/lib/tick-wait";
import { saveCartPhotoRules } from "@/lib/cart-photos";
import { ORDER_STATUSES, type FieldDef, type OrderStatus } from "@/db/schema";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => Number(f.get(k));
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseOrder(f: FormData): OrderInput {
  const masterIds = cleanMasterIds(f.getAll("masterIds"));
  const input = {
    customerName: str(f, "customerName"),
    myDueDate: str(f, "myDueDate"),
    karigarDueDate: str(f, "karigarDueDate"),
    eventDate: str(f, "eventDate"), // optional
    masterId: masterIds[0] ?? 0,
    masterIds,
    details: str(f, "details"),
    // the details for the customer's Order Form; a form without these boxes leaves them as they are
    ...(f.has("hasOrderForm") ? { orderForm: cleanOrderForm(Object.fromEntries(ORDER_FORM_FIELDS.map(([k]) => [k, str(f, `of:${k}`)]))) } : {}),
  };
  // the Front desk form (a new draft for the contract) has no Masters box: the master is chosen later on the customer's page
  const deskDraft = str(f, "intent") === "contract" && !f.get("orderId");
  // the due dates may wait on a customer no master has seen yet: the Front desk form has no date boxes (21 Dec 2026),
  // and that draft can be saved again without them. Sending always needs both.
  const intent = str(f, "intent");
  const existing = f.get("orderId") ? getOrder(num(f, "orderId")) : null;
  const datesMayWait = intent !== "send" && (existing ? !existing.sentAt : deskDraft);
  const dateOk = (v: string) => DATE.test(v) || (datesMayWait && v === "");
  if (intent === "send" && input.customerName && (input.myDueDate === "" || input.karigarDueDate === "")) {
    throw new Error("Set My due date and Karigar due date before you send this to a master.");
  }
  if (!input.customerName || !dateOk(input.myDueDate) || !dateOk(input.karigarDueDate) || (!input.masterId && !deskDraft)) {
    throw new Error("Please fill customer name, both due dates and choose at least one master.");
  }
  if (input.eventDate && !DATE.test(input.eventDate)) throw new Error("The event date is not a valid date.");
  if (!f.has("customerPhone")) return input; // a form without the box leaves the number as it is
  const phone = officePhone(f.get("customerPhone"));
  if (phone === null) throw new Error("Write the customer phone as 10 digits, or with + and the country code.");
  return { ...input, customerPhone: phone || null };
}

/** Stores the pictures chosen in the form for each picture field of one item, as reference pictures. A bad file is skipped. */
async function savePictures(f: FormData, orderId: number, itemId: number, key: string, fields: FieldDef[]) {
  for (const fd of fields) {
    if (!["picture", "text", "longtext", "number", "designnumber"].includes(fd.type)) continue; // a picture pasted into any text or number box is kept under it
    for (const file of f.getAll(`pic:${key}:${fd.key}`)) {
      if (!(file instanceof File) || file.size === 0) continue;
      const saved = await storeUpload(orderId, file, "sharp");
      if (!("error" in saved)) addReferencePhoto({ orderId, itemId, fieldKey: fd.key, ...saved });
    }
  }
}

/**
 * The design of an item is the design number in its Design number box, when that number is in the library: its pictures
 * are copied onto the item (nothing happens when it is unchanged); another number, or an empty box, takes them off.
 */
/**
 * The library design whose pictures the item carries, as chosen with "Choose existing" and "Add pictures" (hidden box
 * dsg:<key>; empty = none). A number typed by hand never adds or takes off pictures (client request, 3 Dec 2026).
 */
async function chooseDesign(f: FormData, orderId: number, itemId: number, key: string, fields: FieldDef[]) {
  if (!fields.some((fd) => fd.type === "designnumber") || !f.has(`dsg:${key}`)) return; // no such box on this form
  const id = Number(f.get(`dsg:${key}`)) || null;
  const ids = (name: string) => String(f.get(name) ?? "").split(",").map(Number).filter((n) => n > 0);
  // saved design pictures crossed off (only reference pictures of this item can go)
  for (const pid of ids(`dsgdel:${key}`)) await removeItemPicture(itemId, pid);
  // the same design as before changes nothing, unless it was picked from the list again (then its pictures are copied afresh)
  await attachDesign(orderId, itemId, id, ids(`dsgskip:${key}`), f.get(`dsgfresh:${key}`) === "1");
}

/**
 * Saves a new order (no orderId) or edits one (orderId). If any field is empty it saves nothing and
 * returns the list of what is missing.
 */
export async function saveOrderAction(prev: EditorState, f: FormData): Promise<EditorState> {
  await requireAdmin();
  const values: Record<string, string> = {};
  for (const [k, v] of f.entries()) if (typeof v === "string") values[k] = k in values ? `${values[k]}
${v}` : v; // checkboxes send several
  const nonce = prev.nonce + 1;

  let input: OrderInput;
  try {
    input = parseOrder(f);
  } catch (e) {
    return { nonce, missing: [], missingKeys: [], values, error: (e as Error).message };
  }

  const orderId = Number(f.get("orderId")) || 0;
  // "Send to master" makes the order visible to him; "Save" on a draft keeps it private, so incomplete work can be saved.
  const send = str(f, "intent") === "send";
  const wasSent = orderId ? !!getOrder(orderId)?.sentAt : false;
  const draftSave = !send && !wasSent; // saving an unsent order: the fields may stay empty
  // the first time a "warn if empty" field is empty the office is warned; pressing the button again (the form then carries this) saves and sends anyway
  const confirmed = str(f, "confirmMissing") === "1";
  // the length warning is passed only for exactly the lengths that were shown: change one to another wrong number and it warns again
  const rules = itemRules();
  const checkItems: CheckItem[] = [];
  const lengthWarning = () => {
    const found = !rules.lengthCheck ? [] : lengthProblems(checkItems, lengthConfig()); // also on a draft save (21 Dec 2026): the office expects the warning there too
    const lengths = found.map((p) => p.text);
    return lengths.length > 0 && str(f, "confirmLengths").replace(/\r\n?/g, "\n") !== lengths.join("\n") /* a browser sends line breaks as CR LF */ ? { lengths, lengthKeys: found.flatMap((p) => p.keys) } : null;
  };
  // design numbers may repeat across orders (nothing to check)
  const designProblem = checkDesignNumbers(input, orderId || undefined);
  if (designProblem) return { nonce, missing: [], missingKeys: [], values, error: designProblem };
  const collect = (key: string, fields: FieldDef[]) => {
    const raw: Record<string, string> = {};
    for (const fd of fields) {
      const name = `v:${key}:${fd.key}`;
      raw[fd.key] = fd.type === "checkboxes" ? f.getAll(name).map(String).join("\n") : String(f.get(name) ?? "");
      raw[noteKey(fd.key)] = String(f.get(`${name}__note`) ?? ""); // the small note under a measurement box
    }
    return cleanValues(fields, raw);
  };
  // the "show design number on Customers list" switch: an unticked box is not sent, so a hidden one says it was there
  const hasSwitch = (key: string) => f.has(`hasDn:${key}`);
  const switchedOff = (key: string) => hasSwitch(key) && !f.has(`showDn:${key}`);

  // PDF files chosen in the form: they must be real PDFs. With a PDF attached (new or already saved), the item fields may stay empty.
  const pdfs = chosenPdfs(f);
  for (const file of pdfs) {
    const bad = await pdfProblem(file);
    if (bad) return { nonce, missing: [], missingKeys: [], values, error: bad };
  }
  const hasPdf = pdfs.length > 0 || (orderId ? listOrderFiles(orderId).length > 0 : false);
  // videos chosen in the form (50 MB each, a real MP4, MOV or WebM); they never count as an order PDF
  const videos = chosenVideos(f);
  for (const file of videos) {
    const bad = await videoProblem(file);
    if (bad) return { nonce, missing: [], missingKeys: [], values, error: bad };
  }
  const savePdfs = async (id: number) => {
    for (const file of pdfs) await addOrderPdf(id, file);
    for (const file of videos) await addOrderVideo(id, file);
  };

  const missing: string[] = [];
  const missingKeys: string[] = [];
  if (orderId) {
    const itemValues = new Map<number, Record<string, string>>();
    const hideDesign = new Map<number, boolean>();
    for (const it of listItems(orderId)) {
      const vals = collect(String(it.id), it.snapshot.fields);
      itemValues.set(it.id, vals);
      checkItems.push({ key: String(it.id), label: it.label, kind: kindOfItem(it.templateId, it.snapshot.templateName), type: it.templateId ? String(it.templateId) : it.snapshot.templateName, never: neverCompared(it.templateId), fields: it.snapshot.fields, values: vals });
      if (hasSwitch(String(it.id))) hideDesign.set(it.id, switchedOff(String(it.id)));
      for (const m of hasPdf || draftSave ? [] : missingFields(it.snapshot.fields, vals)) {
        missing.push(`${it.label}: ${m.label}`);
        missingKeys.push(`${it.id}:${m.key}`);
      }
    }
    const lenA = lengthWarning();
    if ((missing.length && !confirmed) || lenA) return { nonce, missing, missingKeys, values, ...lenA };
    updateOrder(orderId, input, itemValues, hideDesign);
    await savePdfs(orderId);
    await addNotePictures(orderId, f.getAll("pic:notes").filter((x): x is File => x instanceof File));
    for (const it of listItems(orderId)) {
      await savePictures(f, orderId, it.id, String(it.id), it.snapshot.fields);
      await chooseDesign(f, orderId, it.id, String(it.id), it.snapshot.fields);
    }
    if (f.has("b:on")) saveOrderBody(orderId, bodyFromForm((n) => str(f, n))); // the body measurements, when the form showed them
    pretranslateOrder(orderId); // the master's Urdu, Bengali and Hindi get ready in the background
    const fromDesk = getOrder(orderId)?.deskCustomerId;
    if (fromDesk) syncDeskCustomerSoon(fromDesk); // a changed mailing address goes to the POS customer
    if (!wasSent) {
      if (send && sendOrder(orderId)) redirect(`/admin/customers?notify=new:${orderId}`);
      redirect(`/admin/customers?draft=${orderId}`); // Save draft: back to the list
    }
  } else {
    // the Front desk form on a person who already has an unsent customer: change that one, never make it again
    const again = str(f, "intent") === "contract" ? deskDraftId(Number(f.get("deskCustomerId")) || 0) : null;
    if (again) {
      if (f.has("b:on")) saveOrderBody(again, bodyFromForm((n) => str(f, n)));
      redirect(`/admin/front-desk?made=${again}&upd=1#desk-${Number(f.get("deskCustomerId"))}`);
    }
    const items: NewItem[] = [];
    const keys: string[] = [];
    for (const key of f.getAll("itemKey").map(String)) {
      const tpl = templateForItem(Number(f.get(`t:${key}`)));
      if (!tpl) continue;
      const label = String(f.get(`l:${key}`) ?? tpl.snapshot.templateName);
      const vals = collect(key, tpl.snapshot.fields);
      for (const m of hasPdf || draftSave ? [] : missingFields(tpl.snapshot.fields, vals)) {
        missing.push(`${label}: ${m.label}`);
        missingKeys.push(`${key}:${m.key}`);
      }
      items.push({ templateId: tpl.id, label, snapshot: tpl.snapshot, values: vals, hideDesign: switchedOff(key) });
      checkItems.push({ key, label, kind: kindOfItem(tpl.id, tpl.snapshot.templateName), type: String(tpl.id), never: neverCompared(tpl.id), fields: tpl.snapshot.fields, values: vals });
      keys.push(key);
    }
    const lenB = lengthWarning();
    if ((missing.length && !confirmed) || lenB) return { nonce, missing, missingKeys, values, ...lenB };
    // started from a front desk sign-in: the customer keeps pointing at it (email, phone, permission to contact)
    const deskId = Number(f.get("deskCustomerId")) || 0;
    // the studio gave this person's event date: a customer started from them gets it when the form has none
    const fromDeskInput = deskId && getDeskCustomer(deskId) ? { ...input, deskCustomerId: deskId, eventDate: input.eventDate || studioEventDate(deskId) } : input;
    const newId = createOrder(fromDeskInput, items, { draft: !send });
    await savePdfs(newId);
    await addNotePictures(newId, f.getAll("pic:notes").filter((x): x is File => x instanceof File));
    const saved = listItems(newId); // in the same order as the items given
    for (const [n, key] of keys.entries()) {
      await savePictures(f, newId, saved[n].id, key, saved[n].snapshot.fields);
      await chooseDesign(f, newId, saved[n].id, key, saved[n].snapshot.fields);
    }
    if (f.has("b:on")) saveOrderBody(newId, bodyFromForm((n) => str(f, n)));
    pretranslateOrder(newId);
    if (deskId && getDeskCustomer(deskId)) syncDeskCustomerSoon(deskId); // the mailing address goes to the POS customer
    // the Front desk form: the customer is made as a draft and the office stays on Front desk
    if (str(f, "intent") === "contract") redirect(`/admin/front-desk?made=${newId}${deskId ? `#desk-${deskId}` : ""}`);
    redirect(send ? `/admin/customers?notify=new:${newId}` : `/admin/customers?draft=${newId}`);
  }
  redirect(orderId ? `/admin/customers?notify=updated:${orderId}` : "/admin/customers");
}

/** Takes one saved picture off an item (the cross on a picture under a field). */
export async function removeItemPictureAction(itemId: number, photoId: number) {
  await requireAdmin();
  await removeItemPicture(Number(itemId), Number(photoId));
}

/** Takes one picture off the notes of a customer (the cross next to it). */
export async function removeNotePictureAction(orderId: number, photoId: number) {
  await requireAdmin();
  await removeNotePicture(Number(orderId), Number(photoId));
  revalidatePath(`/admin/orders/${orderId}`);
}

/** Takes a PDF off an order (the Remove button next to it). */
export async function removeOrderFileAction(orderId: number, fileId: number) {
  await requireAdmin();
  await removeOrderFile(Number(orderId), Number(fileId));
  revalidatePath(`/admin/orders/${orderId}`);
}

/** Takes a video off an order (the cross next to it). */
export async function removeOrderVideoAction(orderId: number, videoId: number) {
  await requireAdmin();
  await removeOrderVideo(Number(orderId), Number(videoId));
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function addItemAction(f: FormData) {
  await requireAdmin();
  const orderId = Number(f.get("orderId"));
  const tpl = templateForItem(Number(f.get("templateId")));
  if (tpl) {
    const same = listItems(orderId).filter((i) => i.templateId === tpl.id).length;
    addItem(orderId, {
      templateId: tpl.id,
      label: itemLabel(tpl.snapshot.templateName, same, same + 1),
      snapshot: tpl.snapshot,
      values: {},
    });
  }
  redirect(`/admin/orders/${orderId}`);
}

export async function removeItemAction(f: FormData) {
  await requireAdmin();
  const orderId = Number(f.get("orderId"));
  const res = removeItem(orderId, Number(f.get("itemId")));
  redirect(res.ok ? `/admin/orders/${orderId}?removed=1` : `/admin/orders/${orderId}?e=remove-${res.reason}`);
}

/** The up and down arrows on an item's card: value "<itemId>:up" or "<itemId>:down". */
export async function moveItemAction(f: FormData) {
  await requireAdmin();
  const orderId = num(f, "orderId");
  const [itemId, dir] = str(f, "move").split(":");
  if (dir === "up" || dir === "down") moveItem(orderId, Number(itemId), dir);
  redirect(`/admin/orders/${orderId}`);
}

/** Deletes a customer that was never sent to a master (a sent one is refused). */
export async function deleteDraftAction(f: FormData) {
  await requireAdmin();
  const id = num(f, "id");
  const ok = await deleteDraft(id);
  redirect(ok ? "/admin/customers?deleted=1" : `/admin/orders/${id}?e=delete-refused`);
}

/** The office sends some items of an order (or all) back for a remake, with the reason. */
export async function remakeItemsAction(f: FormData) {
  await requireAdmin();
  const orderId = num(f, "orderId");
  const ids = f.getAll("item").map(Number).filter(Boolean);
  const res = remakeItems(orderId, ids, str(f, "reason"));
  redirect(res.ok ? `/admin/customers?notify=updated:${orderId}` : `/admin/orders/${orderId}?e=remake-${res.reason}`);
}

/** Take one item back out of a sent shipment, without a remake: it returns to the master's cart. */
export async function takeBackItemAction(f: FormData) {
  await requireAdmin();
  const orderId = num(f, "orderId");
  const res = takeBackItem(orderId, num(f, "itemId"));
  redirect(`/admin/orders/${orderId}?${res === "ok" ? "takenBack=1" : `e=takeback-${res}`}`);
}

export async function moveOrderAction(f: FormData) {
  await requireAdmin();
  const dir = str(f, "dir") === "up" ? "up" : "down";
  moveOrder(num(f, "id"), dir, Number(f.get("with")) || undefined);
  const back = str(f, "back");
  redirect(back.startsWith("/admin") ? back : "/admin/customers");
}

export async function setStatusAction(f: FormData) {
  await requireAdmin();
  const status = str(f, "status") as OrderStatus;
  if (ORDER_STATUSES.includes(status)) setStatus(num(f, "id"), status);
  redirect(status === "archived" ? "/admin/archive" : status === "cancelled" ? `/admin/customers?notify=cancelled:${num(f, "id")}` : "/admin/customers");
}

/** Make a completed or cancelled customer active again (the office pressed Mark complete or Cancel by mistake). */
export async function reopenOrderAction(f: FormData) {
  await requireAdmin();
  const id = num(f, "id");
  reopenOrder(id);
  redirect(`/admin/orders/${id}`);
}

/** Bring an archived order back to the Finished list. */
export async function unarchiveOrderAction(f: FormData) {
  await requireAdmin();
  unarchiveOrder(num(f, "id"));
  redirect("/admin/archive?view=archived");
}

export async function allowOutOfSequenceAction(f: FormData) {
  await requireAdmin();
  setAllowOutOfSequence(num(f, "id"), str(f, "allow") === "1");
  redirect(`/admin/orders/${num(f, "id")}`);
}

export async function createMasterAction(f: FormData) {
  await requireAdmin();
  const name = str(f, "name");
  const pin = str(f, "pin");
  if (!name || !pin) throw new Error("Name and PIN are required.");
  createMaster({ name, pin, whatsappNumber: str(f, "whatsapp").replace(/\D/g, "") });
  redirect("/admin/masters");
}

/** Renames a master and/or changes his WhatsApp number. */
export async function updateMasterAction(f: FormData) {
  await requireAdmin();
  const id = num(f, "id");
  const res = updateMaster(id, { name: str(f, "name"), whatsappNumber: str(f, "whatsapp") });
  redirect(res === "saved" ? `/admin/masters?saved=${id}` : "/admin/masters?e=no-name");
}

/** The office sets the day counts behind the tags and the pink-to-red colour. */
export async function saveColourRulesAction(f: FormData) {
  await requireAdmin();
  saveColourRules({ urgentDays: str(f, "urgentDays"), soonDays: str(f, "soonDays"), pinkDays: str(f, "pinkDays"), flashDays: str(f, "flashDays"), flashSeconds: str(f, "flashSeconds"), flashOn: f.get("flashOn") ? "1" : "0", shades: str(f, "shades"), paint: str(f, "paint") });
  redirect("/admin/due-colours?saved=1");
}

export async function savePictureSizesAction(f: FormData) {
  await requireAdmin();
  savePictureSizes({ ref: str(f, "ref"), field: str(f, "field"), box: str(f, "box"), other: str(f, "other") });
  redirect("/admin/due-colours?saved=pictures#pictures");
}

export async function saveTickWaitAction(f: FormData) {
  await requireAdmin();
  saveTickWait(str(f, "seconds"));
  saveCartPhotoRules({ bill: str(f, "bill") === "must", pack: str(f, "pack") === "must" });
  redirect("/admin/due-colours?saved=cart#cart");
}

export async function saveItemRulesAction(f: FormData) {
  await requireAdmin();
  saveItemRules({ update: str(f, "update"), suggest: str(f, "suggest") !== "off", lengthCheck: str(f, "lengthCheck") !== "off", gap: str(f, "gap") });
  redirect("/admin/due-colours?saved=items#items");
}

/** The office saved its measurement rules (Settings > Measurement rules). */
export async function saveLengthRulesAction(f: FormData) {
  await requireAdmin();
  let rules: unknown = [];
  try {
    rules = JSON.parse(str(f, "rules") || "[]");
  } catch {
    rules = [];
  }
  saveLengthConfig({ rules, sameLength: str(f, "sameLength") === "1" });
  redirect("/admin/length-rules?saved=1");
}

export async function resetLengthRulesAction() {
  await requireAdmin();
  resetLengthConfig();
  redirect("/admin/length-rules?saved=reset");
}

/** The office saved its body measurement lists (Settings > Body measurements). */
export async function saveBodyMeasuresAction(f: FormData) {
  await requireAdmin();
  let cfg: unknown = null;
  try {
    cfg = JSON.parse(str(f, "config") || "null");
  } catch {
    cfg = null;
  }
  if (!cfg) redirect("/admin/body-measurements");
  saveBodyConfig(cfg);
  redirect("/admin/body-measurements?saved=1");
}

export async function resetBodyMeasuresAction() {
  await requireAdmin();
  resetBodyConfig();
  redirect("/admin/body-measurements?saved=reset");
}

export async function setPinAction(f: FormData) {
  await requireAdmin();
  const pin = str(f, "pin");
  if (pin) setPin(num(f, "id"), pin);
  redirect("/admin/masters");
}

export async function reissueLinkAction(f: FormData) {
  await requireAdmin();
  reissueLink(num(f, "id"));
  redirect("/admin/masters");
}

export async function deleteMasterAction(f: FormData) {
  await requireAdmin();
  const res = deleteMaster(num(f, "id"));
  redirect(res === "deleted" ? "/admin/masters" : "/admin/masters?e=has-work");
}

export async function setMasterActiveAction(f: FormData) {
  await requireAdmin();
  setActive(num(f, "id"), str(f, "active") === "1");
  redirect("/admin/masters");
}

export async function reviewPhotoAction(f: FormData) {
  await requireAdmin();
  const decision = str(f, "decision") === "approved" ? "approved" : "rejected";
  const res = reviewPhoto(num(f, "id"), decision, str(f, "comment"));
  redirect(res.ok ? `/admin/review?told=${num(f, "id")}` : `/admin/review?e=${res.reason}`);
}

export async function completeStageAdminAction(f: FormData) {
  await requireAdmin();
  const orderId = num(f, "orderId");
  // force = "Mark done anyway": skips the photo and fields check when a step cannot be finished the normal way
  const res = completeStage({ by: "admin", force: str(f, "force") === "1" }, num(f, "itemId"), str(f, "stageKey"));
  redirect(`/admin/orders/${orderId}${res.ok ? "" : `?e=${res.reason}`}`);
}

/** The step buttons inside the customer form: step = "itemId:stageKey" or "itemId:stageKey:force". */
export async function stepAdminAction(f: FormData) {
  await requireAdmin();
  const orderId = num(f, "orderId");
  const [itemId, stageKey, mode] = str(f, "step").split(":");
  // "undo" opens the last finished step again (a step finished by mistake)
  const res = mode === "undo" ? undoStage({ by: "admin" }, Number(itemId), stageKey ?? "") : completeStage({ by: "admin", force: mode === "force" }, Number(itemId), stageKey ?? "");
  redirect(`/admin/orders/${orderId}${res.ok ? "" : `?e=${res.reason}`}`);
}

/** A note on one step, from inside an item's card: target = "itemId:stageKey". */
export async function stepNoteAction(f: FormData) {
  await requireAdmin();
  const orderId = num(f, "orderId");
  const target = str(f, "target");
  const [itemId, ...rest] = target.split(":");
  addStageNote({ by: "admin" }, Number(itemId), rest.join(":"), String(f.get(`note:${target}`) ?? ""));
  redirect(`/admin/orders/${orderId}`);
}

/** The office's instruction for one step: target = "itemId:stageKey". An empty text removes it. */
export async function instructionAction(f: FormData) {
  await requireAdmin();
  const orderId = num(f, "orderId");
  const target = str(f, "target");
  const [itemId, ...rest] = target.split(":");
  setInstruction(Number(itemId), rest.join(":"), String(f.get(`instr:${target}`) ?? ""));
  redirect(`/admin/orders/${orderId}`);
}

/** Copy the category's current form and steps into one item of an existing customer. */
export async function refreshItemAction(f: FormData) {
  await requireAdmin();
  const orderId = num(f, "orderId");
  const res = refreshItemFromCategory(num(f, "itemId"));
  redirect(`/admin/orders/${orderId}${res === "ok" ? "?updated=1" : `?e=refresh-${res}`}`);
}
