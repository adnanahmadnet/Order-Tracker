"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import type { FieldDef } from "@/db/schema";
import { isDesignBox, itemDesign, itemLabel, noteFieldKeys, noteKey } from "@/lib/items";
import { daysUntil } from "@/lib/colour";
import { canCopy, copiedValues, matchBoxes, pictureBoxes } from "@/lib/copy-values";
import { emptyEditorState, type EditorItem, type EditorState } from "@/lib/editor-state";
import type { BodyForm } from "@/lib/body-form";
import { BodyBoxes } from "./BodyBoxes";
import { BodyPick } from "./BodyPick";
import { FieldRow } from "./FieldRow";
import { MasterPicker } from "./MasterPicker";
import { PictureStore } from "./PictureInput";
import { NotePictures } from "./NotePictures";
import { RemoveItemButton } from "./RemoveItemButton";
import { OrderPdfBox, type PdfRow } from "./OrderPdfBox";
import { OrderVideoBox, type VideoRow } from "./OrderVideoBox";
import type { DesignOption } from "./DesignPicker";
import { sectionOfGroup } from "@/lib/design-section";
import { ORDER_FORM_FIELDS } from "@/lib/contract-template";
import { Icon } from "./Icon";
import { LengthAsk } from "./LengthAsk";
import { DateInput } from "./DateInput";
import { Field, RequiredMark, SIDE_LABEL, SIDE_ROW, btnPrimary, btnSecondary, input, card } from "./ui";

type Master = { id: number; name: string };

/** the boxes the Front desk form shows on an item: its design number and its pictures */
const deskField = (f: FieldDef) => isDesignBox(f) || f.type === "picture";

/** Categories the admin can add to a NEW customer: tick the ones the customer needs, and their fields open below. */
export type CategoryPicker = {
  groups: { id: number; name: string; items: { templateId: number; name: string; colour: string }[] }[];
  templates: Record<number, { name: string; colour: string; fields: FieldDef[] }>;
  initial?: Record<number, number>;
};
type Base = {
  customerName?: string;
  customerPhone?: string | null; // typed by the office, else from the front desk sign-in
  myDueDate?: string;
  karigarDueDate?: string;
  eventDate?: string | null;
  masterId?: number;
  masterIds?: number[]; // every master of the order
  details?: string;
  designNumber?: string | null;
  deskCustomerId?: number | null; // a new customer started from a front desk sign-in
  orderForm?: Record<string, string> | null; // the details typed for the customer's Order Form
};

export function OrderEditor({
  action,
  masters,
  base = {},
  items,
  orderId,
  picker,
  formId,
  afterMasters,
  pdfs = [],
  videos = [],
  designs = [],
  openItem,
  desk = false,
  body,
  deskClose,
  deskSaveLabel,
}: {
  /** the Front desk form when this person already has an unsent customer: the save changes it ("Save changes to #12") */
  deskSaveLabel?: string;
  /** the Front desk form: where "Close the form" beside Save goes */
  deskClose?: string;
  /** the customer's body measurements: the lines to draw (the office's list with what is saved) and the notes to pick from */
  body?: BodyForm;
  /** the Front desk form: no PDF or video, each item shows only its design number and pictures, Save goes to Order form (the Contracts page) */
  desk?: boolean;
  openItem?: string; // the key of an item to show: unfolded and scrolled to
  designs?: DesignOption[]; // the office's design library: the Design number box of an item is a dropdown of it
  pdfs?: PdfRow[]; // PDFs already attached to this customer
  videos?: VideoRow[]; // videos already attached to this customer
  action: (prev: EditorState, f: FormData) => Promise<EditorState>;
  masters: Master[];
  base?: Base;
  items: EditorItem[];
  orderId?: number;
  submitLabel: string;
  picker?: CategoryPicker;
  afterMasters?: React.ReactNode; // shown right under the masters (the page puts "Add another item" here)
  formId?: string; // when set, the page puts the Save button itself (with form="<formId>") and this form shows none
}) {
  const [state, formAction, pending] = useActionState(action, emptyEditorState);
  // pictures chosen but not saved yet; kept here while the form is shown again after a warning
  const [pictures] = useState(() => new Map<string, File[]>());
  // After a warning, show what the user typed instead of the saved values.
  const pick = (name: string, initial: string | undefined) => state.values[name] ?? initial ?? "";

  // new customer: which categories are ticked. Each one opens its own section of fields below.
  // (A link that asks for more than one of a category still gets them; the tick box just switches it on or off.)
  const [counts, setCounts] = useState<Record<number, number>>(picker?.initial ?? {});
  const toggle = (id: number) => setCounts((c) => ({ ...c, [id]: c[id] ? 0 : 1 }));
  const chosen: EditorItem[] = [];
  for (const g of picker?.groups ?? []) {
    for (const it of g.items) {
      const qty = counts[it.templateId] ?? 0;
      const tpl = picker?.templates[it.templateId];
      if (!tpl) continue;
      for (let i = 0; i < qty; i++) {
        // the key stays the same for the same category and position, so what was typed is kept when a number changes
        chosen.push({ key: `t${it.templateId}i${i}`, templateId: it.templateId, label: itemLabel(tpl.name, i, qty), colour: tpl.colour, fields: tpl.fields, values: {}, group: g.name });
      }
    }
  }
  const allItems = [...items, ...chosen];
  // an existing customer whose saved Karigar due date has passed: the date box turns red and says by how much
  const late = orderId && base.karigarDueDate ? -daysUntil(base.karigarDueDate) : 0;
  // a customer started on Front desk has no due dates yet: they may stay empty until it is sent (the server refuses to send without them)
  const datesWait = Boolean(orderId && (!base.myDueDate || !base.karigarDueDate));

  // after a save that found empty required fields: open the item, scroll to the first empty field and put the cursor in it
  useEffect(() => {
    const first = state.missingKeys[0] ?? state.lengthKeys?.[0];
    if (!first) return;
    const [itemKey, ...rest] = first.split(":");
    const el = document.getElementById(`f-${itemKey}-${rest.join(":")}`);
    if (!el) return;
    const card = el.closest("details");
    if (card) card.open = true;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.querySelector<HTMLElement>("input, textarea, select")?.focus({ preventScroll: true });
  }, [state.nonce, state.missingKeys, state.lengthKeys]);

  // "Copy values from Sherwani": the item's boxes are drawn again with these (unsaved until Save). Only for the form as it
  // is now: after a save with a warning, what was typed comes back instead.
  const [copies, setCopies] = useState<Record<string, { n: number; nonce: number; values: Record<string, string>; pictures: number }>>({});
  const [copying, setCopying] = useState(false); // while the pictures are fetched
  const [copyError, setCopyError] = useState<string | null>(null); // the item whose pictures could not all be fetched
  const [nothing, setNothing] = useState<string | null>(null); // the item whose chosen source had nothing to copy
  // the pictures a copy added and not saved yet, so copying again does not add them twice
  const [copied] = useState(() => new WeakSet<File>());
  const copyOf = (key: string) => (copies[key]?.nonce === state.nonce ? copies[key] : undefined);
  /** what is in an item's boxes right now (typed or saved), by field key */
  const boxes = (form: FormData, item: EditorItem) => {
    const out: Record<string, string> = {};
    for (const f of item.fields) {
      const name = `v:${item.key}:${f.key}`;
      out[f.key] = f.type === "checkboxes" ? form.getAll(name).map(String).join("\n") : String(form.get(name) ?? "");
      out[noteKey(f.key)] = String(form.get(`${name}__note`) ?? "");
    }
    return out;
  };
  /** a saved picture as a file again, so it is saved on the other item like a picture picked by hand */
  const fetchPicture = async (id: number) => {
    const res = await fetch(`/api/admin/photos/${id}`);
    if (!res.ok) throw new Error("not found");
    const blob = await res.blob();
    return new File([blob], `copy-${id}.${blob.type.split("/")[1] || "jpg"}`, { type: blob.type });
  };
  const copyValues = async (formEl: HTMLFormElement, from: EditorItem, to: EditorItem) => {
    const read = () => {
      const form = new FormData(formEl);
      return copiedValues(from.fields, to.fields, boxes(form, from), boxes(form, to));
    };
    const { replaced, copied: boxCount } = read();
    if (boxCount === 0) {
      setNothing(to.key);
      return;
    }
    setNothing(null);
    if (replaced > 0 && !window.confirm(`Replace ${replaced} filled ${replaced === 1 ? "box" : "boxes"} on ${to.label} with the values from ${from.label}?`)) return;
    setCopying(true);
    setCopyError(null);
    // the pictures under the boxes: the saved ones and the ones still waiting for Save. A box of the target that
    // already has saved pictures keeps only its own.
    let added = 0;
    const partner = new Map(matchBoxes(from.fields, to.fields).map((p) => [p.to.key, p.from.key]));
    const sourcePics = new Set(pictureBoxes(from.fields).map((f) => f.key));
    for (const f of pictureBoxes(to.fields)) {
      const fromKey = partner.get(f.key);
      if (!fromKey || !sourcePics.has(fromKey)) continue; // no box with this name on the other item
      if ((to.photos ?? []).some((p) => p.fieldKey === f.key)) continue;
      const name = `pic:${to.key}:${f.key}`;
      const own = (pictures.get(name) ?? []).filter((file) => !copied.has(file));
      const more: File[] = [];
      try {
        for (const p of (from.photos ?? []).filter((x) => x.fieldKey === fromKey)) more.push(await fetchPicture(p.id));
      } catch {
        setCopyError(to.key);
      }
      for (const file of pictures.get(`pic:${from.key}:${fromKey}`) ?? []) more.push(new File([file], file.name, { type: file.type }));
      more.forEach((file) => copied.add(file));
      pictures.set(name, [...own, ...more]);
      added += more.length;
    }
    const { values } = read(); // read again: something may have been typed while the pictures were fetched
    setCopies((c) => ({ ...c, [to.key]: { n: (c[to.key]?.n ?? 0) + 1, nonce: state.nonce, values, pictures: added } }));
    setCopying(false);
  };

  useEffect(() => {
    if (openItem) document.getElementById(`item-${openItem}`)?.scrollIntoView({ block: "start" });
  }, [openItem]);

  // nobody chosen as master: say so at the Masters box before anything is sent
  const [noMaster, setNoMaster] = useState(false);

  return (
    <PictureStore.Provider value={pictures}>
    <form
      id={formId}
      action={formAction}
      key={state.nonce}
      className="space-y-3"
      onSubmit={(e) => {
        if (!desk && new FormData(e.currentTarget).getAll("masterIds").length === 0) {
          e.preventDefault();
          setNoMaster(true);
          document.getElementById("masters-field")?.scrollIntoView({ block: "center", behavior: "smooth" });
        }
      }}
    >
      {orderId ? <input type="hidden" name="orderId" value={orderId} /> : null}

      {state.error && <p role="alert" className="alert alert-error text-lg font-medium">{state.error}</p>}

      {/* the Front desk form (21 Dec 2026): no Customer details card and no order form boxes. The name comes from the sign-in;
          the due dates and the rest are filled later on the customer's page, before it is sent to a master. */}
      {desk ? (
        <>
          {base.customerName ? (
            <input type="hidden" name="customerName" value={base.customerName} />
          ) : (
            <div className="rounded-3xl border border-rule bg-paper-2 p-5 shadow-sm">
              <Field label="Customer name" required side>
                <input name="customerName" required defaultValue={pick("customerName", "")} className={input} />
              </Field>
            </div>
          )}
          {base.deskCustomerId ? <input type="hidden" name="deskCustomerId" value={base.deskCustomerId} /> : null}
          {base.customerPhone ? <input type="hidden" name="customerPhone" value={base.customerPhone} /> : null}
        </>
      ) : (
      <div className="rounded-3xl border border-rule bg-paper-2 p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-3 border-b border-rule pb-4">
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-deep">
            <Icon name="customers" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-medium leading-tight">{orderId ? "Customer details" : "Add customer details"}</h2>
            <p className="text-sm text-muted">
              {desk ? "Name and due dates. You choose the master later." : "Name, masters and due dates."} <RequiredMark /> means it must be filled in.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 divide-y divide-rule/70 [&>*]:py-3 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
          <Field label="Customer name" required side>
            <input name="customerName" required defaultValue={pick("customerName", base.customerName)} className={input} />
            {!orderId && base.deskCustomerId ? <input type="hidden" name="deskCustomerId" value={base.deskCustomerId} /> : null}
          </Field>
          {/* not on the Front desk form: the master is chosen later on the customer's page */}
          {!desk && (
          <div id="masters-field" className={`scroll-mt-24 ${SIDE_ROW}`}>
            <span className={SIDE_LABEL}>
              Masters
              <RequiredMark />
            </span>
            <div className="min-w-0">
            <MasterPicker
              masters={masters}
              initial={
                "masterIds" in state.values
                  ? state.values.masterIds.split("\n").map(Number)
                  : (base.masterIds ?? (base.masterId ? [base.masterId] : []))
              }
              onChange={() => setNoMaster(false)}
            />
            {noMaster && (
              <p role="alert" className="mt-1 flex items-center gap-1.5 text-sm font-medium text-bad">
                <Icon name="alert" className="h-4 w-4 shrink-0" />
                Please choose a master
              </p>
            )}
            </div>
          </div>
          )}
          <Field label="My due date" note="Only you see this" required side>
            <DateInput name="myDueDate" required={!datesWait} defaultValue={pick("myDueDate", base.myDueDate)} />
          </Field>
          <Field label="Event date" note="Only you see this" side>
            <DateInput name="eventDate" defaultValue={pick("eventDate", base.eventDate ?? "")} />
          </Field>
          <div>
            <Field label="Karigar due date" note="The master sees this" required side>
              <DateInput name="karigarDueDate" required={!datesWait} defaultValue={pick("karigarDueDate", base.karigarDueDate)} className={late > 0 ? "!border-bad !bg-bad-soft" : ""} />
            </Field>
            {datesWait && (
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-bad sm:ms-[13.75rem]">
                <Icon name="alert" className="h-4 w-4" />
                Set both due dates before you send this to a master.
              </p>
            )}
            {late > 0 && (
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-bad sm:ms-[13.75rem]">
                <Icon name="alert" className="h-4 w-4" />
                Overdue by {late} {late === 1 ? "day" : "days"}
              </p>
            )}
          </div>
          <Field label="Customer phone" note="The master never sees this" side>
            <input type="tel" name="customerPhone" defaultValue={pick("customerPhone", base.customerPhone ?? "")} maxLength={30} placeholder="713-555-0123" className={input} />
          </Field>
        </div>
        {/* what the paper Order Form has and the app does not: shown to the customer on the contract, never to a master */}
        <div className="mt-5 border-t border-rule pt-4">
          <input type="hidden" name="hasOrderForm" value="1" />
          <div className="mb-4 flex items-center gap-3 rounded-xl border-s-4 border-accent bg-accent-soft/60 px-4 py-3">
            <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent text-white">
              <Icon name="note" className="h-5 w-5 text-white" />
            </span>
            <div className="min-w-0">
              <h3 className="max-w-none text-lg font-semibold leading-tight text-accent-deep">For the customer&apos;s order form</h3>
              <p className="text-sm text-ink-2">The customer sees these on the contract. The master never does.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 divide-y divide-rule/70 [&>*]:py-3 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
            {ORDER_FORM_FIELDS.map(([key, label, hint]) => (
              <Field key={key} label={label} side>
                <input name={`of:${key}`} defaultValue={pick(`of:${key}`, base.orderForm?.[key] ?? "")} maxLength={200} placeholder={hint} className={input} />
              </Field>
            ))}
          </div>
        </div>
      </div>
      )}

      {afterMasters}

      {/* the PDF and the video side by side on a wide screen, one under the other on a phone (not on the Front desk form) */}
      {!desk && (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <OrderPdfBox orderId={orderId} files={pdfs} />
          <OrderVideoBox orderId={orderId} files={videos} />
        </div>
      )}

      {picker && (
        <section className="space-y-3">
          <h2 className="text-xl font-medium">What does this customer need?</h2>
          {picker.groups.length === 0 ? (
            <p className="text-lg">
              No items yet.{" "}
              <Link href="/admin/templates" className="link font-medium">
                Set them up
              </Link>
              , or save the customer without categories.
            </p>
          ) : (
            <>
              <p className="text-lg">{desk ? "Tick each item this customer needs. Add its design number and pictures below." : "Tick each item this customer needs. Its fields open below."}</p>
              {picker.groups.map((g) => (
                <div key={g.id} className="space-y-2">
                  <h3 className="text-lg font-medium">{g.name}</h3>
                  <div className="flex flex-wrap gap-2">
                    {g.items.map((it) => {
                      const on = (counts[it.templateId] ?? 0) > 0;
                      return (
                        <label
                          key={it.templateId}
                          className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 py-1 text-base ${on ? "bg-accent-soft text-accent-deep" : "bg-paper-3 text-ink"}`}
                        >
                          <input
                            type="checkbox"
                            name={`q${it.templateId}`}
                            value="1"
                            checked={on}
                            onChange={() => toggle(it.templateId)}
                            className="checkbox checkbox-sm checkbox-primary"
                          />
                          {it.name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </>
          )}
        </section>
      )}

      {allItems.map((item) => (
        <section key={item.key} id={`item-${item.key}`} className={`${card} scroll-mt-20 overflow-hidden border-s-4 !p-0`} style={{ borderInlineStartColor: item.colour }}>
          {/* with more than two items the cards start closed, so the page stays short; the chips under each name say where it is */}
          {/* a saved customer: an item with everything filled in starts closed, one with something still empty starts open; a new customer keeps the old rule */}
          <details open={desk || item.key === openItem || (orderId && item.progress && item.progress.total > 0 ? item.progress.filled < item.progress.total : allItems.length <= 2)} className="group">
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden" title="Tap to minimize or open">
              {(() => {
                const design = orderId ? itemDesign(item.fields, item.values, base.designNumber) : "";
                const pr = item.progress && item.progress.total > 0 ? item.progress : null;
                const full = !!pr && pr.filled >= pr.total;
                // the summary sentence starts with the field count, which the bar already shows: the rest become small tags
                const tags = (item.summary ?? "").split(". ").slice(1).filter(Boolean);
                const tagClass = (t: string) =>
                  t === "All done" ? "bg-ok-soft text-ok" : /still empty|Remade/.test(t) ? "bg-bad-soft text-bad" : "bg-accent-soft text-accent-deep";
                // a saved customer: arrows to move the item up or down (they send to form="move-item-form" on the page) and the Remove cross
                const at = orderId ? items.indexOf(item) : -1;
                const up = at > 0;
                const down = at >= 0 && at < items.length - 1;
                const remove = Boolean(orderId && item.removable);
                const arrow = "grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-paper-2";
                return (
                  <div className="flex items-start gap-3 p-4">
                    <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-lg font-semibold uppercase text-white" style={{ background: item.colour }}>
                      {item.label.trim().charAt(0)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h2 className="text-xl font-semibold leading-tight">{item.label}</h2>
                        {tags.map((t) => (
                          <span key={t} className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${tagClass(t)}`}>
                            {t}
                          </span>
                        ))}
                      </span>
                      {orderId && base.customerName && (
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-base text-muted">
                          <span>{base.customerName}</span>
                          {design && (
                            <span className="rounded-md bg-paper-3 px-2 py-0.5 text-sm text-ink-2">
                              Design <b className="font-semibold text-ink">{design}</b>
                            </span>
                          )}
                        </span>
                      )}
                      {pr && (
                        <span className="mt-2 flex max-w-md items-center gap-2.5">
                          <span aria-hidden className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-paper-3">
                            <span className={`block h-full rounded-full ${full ? "bg-ok" : "bg-accent"}`} style={{ width: `${Math.round((pr.filled / pr.total) * 100)}%` }} />
                          </span>
                          <span className={`shrink-0 text-sm font-medium ${full ? "text-ok" : "text-ink-2"}`}>
                            {pr.filled} of {pr.total} filled
                          </span>
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center rounded-full bg-paper-3 p-0.5">
                      {up && (
                        <button type="submit" form="move-item-form" name="move" value={`${item.key}:up`} title="Move up" aria-label={`Move ${item.label} up`} className={arrow}>
                          <Icon name="up" className="h-5 w-5" />
                        </button>
                      )}
                      {down && (
                        <button type="submit" form="move-item-form" name="move" value={`${item.key}:down`} title="Move down" aria-label={`Move ${item.label} down`} className={arrow}>
                          <Icon name="down" className="h-5 w-5" />
                        </button>
                      )}
                      {remove && <RemoveItemButton itemId={item.key} label={item.label} />}
                      {/* an item already sent in a shipment cannot be removed: a lock says so where the cross would be */}
                      {orderId && item.removable === false && (
                        <span role="img" title="Already sent, cannot be removed" aria-label={`${item.label} was already sent, it cannot be removed`} className="grid h-9 w-9 shrink-0 cursor-help place-items-center text-muted">
                          <Icon name="lock" className="h-4 w-4 text-muted" />
                        </span>
                      )}
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper-2 text-ink">
                        <Icon name="chevron" className="h-5 w-5 transition-transform group-open:rotate-180" />
                      </span>
                    </span>
                  </div>
                );
              })()}
              {item.fields.some(isDesignBox) && (
                <div className="border-t border-rule/70 px-4 py-1.5">
                  <label className="flex min-h-9 w-fit cursor-pointer items-center gap-2 text-sm font-medium text-ink-2">
                    <input
                      type="checkbox"
                      name={`showDn:${item.key}`}
                      defaultChecked={`hasDn:${item.key}` in state.values ? `showDn:${item.key}` in state.values : !item.hideDesign}
                      className="toggle toggle-primary toggle-sm shrink-0"
                    />
                    Show design number on main screens
                  </label>
                </div>
              )}
              {item.facts && item.facts.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-rule/70 bg-paper-3/50 px-4 py-2.5 group-open:hidden">
                  {item.facts.map((f) => (
                    <span key={f.label} className="rounded-lg border border-rule bg-paper-2 px-2.5 py-1 text-sm text-muted">
                      <span className="inline-block first-letter:uppercase">{f.label}</span> <b className="font-semibold text-ink">{f.value}</b>
                    </span>
                  ))}
                </div>
              )}
            </summary>
            <div className="grid grid-cols-1 gap-y-3 border-t border-rule/70 p-4">
              <input type="hidden" name="itemKey" value={item.key} />
              {item.templateId ? <input type="hidden" name={`t:${item.key}`} value={item.templateId} /> : null}
              <input type="hidden" name={`l:${item.key}`} value={item.label} />
              {item.fields.some(isDesignBox) && <input type="hidden" name={`hasDn:${item.key}`} value="1" />}
              {orderId && item.extra && <div>{item.extra}</div>}
              {/* the body measurement comments named after this item come here by themselves */}
              {item.bodyComments?.map((c) => (
                <div key={c.name} className="flex items-start gap-3 rounded-2xl border border-accent/25 bg-accent-soft/50 px-4 py-3">
                  <Icon name="note" className="mt-0.5 h-5 w-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-accent-deep">Comment for {c.name} <span className="font-normal text-muted">from Body measurements</span></p>
                    <p className="whitespace-pre-wrap break-words text-base">{c.text}</p>
                  </div>
                </div>
              ))}
              {item.fields.length === 0 && <p>This item has no fields yet.</p>}
              {desk && item.fields.length > 0 && !item.fields.some(deskField) && (
                <p className="text-muted">This item has no design number or picture box. Fill in the rest later on the customer&apos;s page.</p>
              )}
              {/* take another item's values (any kind: the boxes with the same name), then change what differs */}
              {!desk && allItems.some((o) => o.key !== item.key && canCopy(o.fields, item.fields)) && (
                <div className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 ${copyOf(item.key) && !copying && copyError !== item.key ? "border-ok/30 bg-ok-soft" : "border-accent/25 bg-accent-soft/40"}`}>
                  <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white ${copyOf(item.key) ? "text-ok" : "text-accent-deep"}`}>
                    <Icon name={copyOf(item.key) ? "check" : "copy"} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="text-base font-medium leading-tight">Copy from another item</p>
                    <p role="status" className="text-sm text-muted">
                      {copying
                        ? "Copying..."
                        : nothing === item.key
                          ? "That item has nothing filled in to copy yet."
                          : copyError === item.key
                          ? "Some pictures could not be copied. Press the button again."
                          : copyOf(item.key)
                            ? `Copied${copyOf(item.key)!.pictures ? ` with ${copyOf(item.key)!.pictures} picture${copyOf(item.key)!.pictures === 1 ? "" : "s"}` : ""}. Change what differs, then save.`
                            : "Boxes with the same name are copied. Not the design number or reference pictures."}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {allItems
                      .filter((o) => o.key !== item.key && canCopy(o.fields, item.fields))
                      .map((o) => (
                        <button
                          key={o.key}
                          type="button"
                          disabled={copying}
                          onClick={(e) => void copyValues(e.currentTarget.form!, o, item)}
                          aria-label={`Copy values from ${o.label}`}
                          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-accent/40 bg-white px-4 text-sm font-medium text-accent-deep shadow-sm transition-colors hover:border-accent hover:bg-accent hover:text-white disabled:cursor-wait disabled:opacity-60"
                        >
                          <Icon name="copy" className="h-4 w-4" /> {o.label}
                        </button>
                      ))}
                  </div>
                </div>
              )}
              {[...item.fields.filter((f) => f.type !== "picture"), ...item.fields.filter((f) => f.type === "picture")].filter((f) => !desk || deskField(f)).map((f) => {
                const name = `v:${item.key}:${f.key}`;
                const copy = copyOf(item.key);
                // a picture pasted into a text box is kept under that box (its own key), not in the picture area
                const photos = (item.photos ?? []).filter((p) => p.fieldKey === f.key);
                return (
                  <div key={`${f.key}:${copy?.n ?? 0}`} id={`f-${item.key}-${f.key}`} className={`scroll-mt-24 flex flex-col ${desk || f.type === "heading" ? "" : "border-b border-rule/70 pb-3 last:border-b-0 last:pb-0"} ${f.type === "heading" ? "mt-2 first:mt-0" : ""}`}>
                    <FieldRow
                      after={
                        noteFieldKeys(item.fields).has(f.key) ? (
                          <div className="flex items-center gap-2">
                            <input
                              name={`${name}__note`}
                              defaultValue={copy ? copy.values[noteKey(f.key)] : pick(`${name}__note`, item.values[noteKey(f.key)])}
                              maxLength={40}
                              placeholder="Small note, e.g. Add 1 inch"
                              aria-label={`Small note for ${f.label}`}
                              className={`${input} min-w-0 flex-1 text-sm`}
                            />
                            {/* take one of the customer's body measurements into this box */}
                            {body && body.rows.length > 0 && <BodyPick name={name} label={f.label} />}
                          </div>
                        ) : undefined
                      }
                      f={f}
                      name={name}
                      value={copy ? (copy.values[f.key] ?? "") : pick(name, item.values[f.key])}
                      compact
                      side={!desk}
                      bigPictures={desk}
                      designs={designs}
                      designPick={f.type === "designnumber" ? { now: pick(`dsg:${item.key}`, item.designId ? String(item.designId) : ""), saved: item.designId ? String(item.designId) : "", photos: item.designPhotoIds ?? [], section: sectionOfGroup(item.group) } : undefined}
                      missing={state.missingKeys.includes(`${item.key}:${f.key}`)}
                      saved={orderId && item.photos ? { itemId: Number(item.key), photos } : undefined}
                    />
                    {state.lengthKeys?.includes(`${item.key}:${f.key}`) && (
                      <p role="alert" className={`order-last mt-1 text-sm font-medium text-bad ${desk ? "" : "sm:ms-[14rem]"}`}>
                        Check this length
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </details>
        </section>
      ))}

      {/* the customer's body measurements (Settings > Body measurements); office only */}
      {body && <BodyBoxes key={`body:${state.nonce}`} form={body} pick={pick} startOpen={desk} />}

      {/* not on the Front desk form (22 Dec 2026): the comments of the body measurements are used there */}
      {!formId && !desk && <NotePictures defaultValue={pick("details", base.details)} />}

      {/* after the warning, the next press goes through even with these empty */}
      {state.missing.length > 0 && <input type="hidden" name="confirmMissing" value="1" />}
      {state.missing.length > 0 && (
        <div role="alert" className="alert alert-warning block space-y-3 border-2">
          <p className="text-lg font-medium">You haven&apos;t given:</p>
          <ul className="list-disc pl-6 text-lg">
            {state.missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          <p className="text-base">Nothing was sent yet. Fill these in, or press the button again to send anyway.</p>
        </div>
      )}

      {/* the lengths that were shown: the next press goes through only while they are still the same ones */}
      {state.lengths && state.lengths.length > 0 && <input type="hidden" name="confirmLengths" value={state.lengths.join("\n")} readOnly />}
      {/* asked in a pop-up; after "Change it" a quiet line stays, so the office still knows nothing was saved */}
      {state.lengths && state.lengths.length > 0 && <LengthAsk lengths={state.lengths} intent={state.values.intent} />}
      {state.lengths && state.lengths.length > 0 && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl border border-warning/40 bg-warning/15 px-4 py-3 text-base">
          <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0" />
          <span>Not saved yet: check the measurement{state.lengths.length === 1 ? "" : "s"} marked above, then save. Saving again as it is also works.</span>
        </p>
      )}

      {!formId && desk && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="submit" name="intent" value="contract" disabled={pending} className={`${btnPrimary} w-full sm:w-auto`}>
              {pending ? "Saving..." : deskSaveLabel ?? "Save customer"}
            </button>
            {deskClose && (
              <Link href={deskClose} className={`${btnSecondary} w-full sm:w-auto`}>
                Close the form
              </Link>
            )}
          </div>
          <p className="text-sm text-muted">{deskSaveLabel ? "This changes the customer already started for this person." : "Saved as a draft. Add the items, dates and master on the customer's page."}</p>
        </div>
      )}
      {!formId && !desk && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-3">
            <button type="submit" name="intent" value="draft" disabled={pending} className={`${btnSecondary} min-w-0 flex-1 basis-48`}>
              {pending ? "Saving..." : "Save, send later"}
            </button>
            <button type="submit" name="intent" value="send" disabled={pending} className={`${btnPrimary} min-w-0 flex-1 basis-48`}>
              {pending ? "Saving..." : "Save and send to master"}
            </button>
          </div>
          <p className="text-sm text-muted">A saved customer stays private until you send it. Then the master sees it.</p>
        </div>
      )}
    </form>
    </PictureStore.Provider>
  );
}
