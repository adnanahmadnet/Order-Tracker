"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import type { FieldDef } from "@/db/schema";
import { isDesignBox, itemDesign, itemLabel, noteFieldKeys, noteKey } from "@/lib/items";
import { daysUntil } from "@/lib/colour";
import { copiedValues, pictureBoxes, sameForm } from "@/lib/copy-values";
import { emptyEditorState, type EditorItem, type EditorState } from "@/lib/editor-state";
import { FieldRow, isWideField } from "./FieldRow";
import { MasterPicker } from "./MasterPicker";
import { PictureStore } from "./PictureInput";
import { NotePictures } from "./NotePictures";
import { RemoveItemButton } from "./RemoveItemButton";
import { OrderPdfBox, type PdfRow } from "./OrderPdfBox";
import { OrderVideoBox, type VideoRow } from "./OrderVideoBox";
import { FieldProgress } from "./FieldProgress";
import type { DesignOption } from "./DesignPicker";
import { sectionOfGroup } from "@/lib/design-section";
import { ORDER_FORM_FIELDS } from "@/lib/contract-template";
import { Icon } from "./Icon";
import { Field, RequiredMark, btnPrimary, btnSecondary, input, card } from "./ui";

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
}: {
  /** the Front desk form: no PDF or video, each item shows only its design number and pictures, Save goes to Contracts */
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
      return copiedValues(to.fields, boxes(form, from), boxes(form, to));
    };
    const { replaced } = read();
    if (replaced > 0 && !window.confirm(`Replace ${replaced} filled ${replaced === 1 ? "box" : "boxes"} on ${to.label} with the values from ${from.label}?`)) return;
    setCopying(true);
    setCopyError(null);
    // the pictures under the boxes: the saved ones and the ones still waiting for Save. A box of the target that
    // already has saved pictures keeps only its own.
    let added = 0;
    for (const f of pictureBoxes(to.fields)) {
      if ((to.photos ?? []).some((p) => p.fieldKey === f.key)) continue;
      const name = `pic:${to.key}:${f.key}`;
      const own = (pictures.get(name) ?? []).filter((file) => !copied.has(file));
      const more: File[] = [];
      try {
        for (const p of (from.photos ?? []).filter((x) => x.fieldKey === f.key)) more.push(await fetchPicture(p.id));
      } catch {
        setCopyError(to.key);
      }
      for (const file of pictures.get(`pic:${from.key}:${f.key}`) ?? []) more.push(new File([file], file.name, { type: file.type }));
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
        <div className="grid grid-cols-1 gap-x-4 gap-y-4 md:grid-cols-2">
          <Field label="Customer name" required upper>
            <input name="customerName" required defaultValue={pick("customerName", base.customerName)} className={input} />
            {!orderId && base.deskCustomerId ? <input type="hidden" name="deskCustomerId" value={base.deskCustomerId} /> : null}
          </Field>
          {/* not on the Front desk form: the master is chosen later on the customer's page */}
          {!desk && (
          <div id="masters-field" className="scroll-mt-24">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">
              Masters
              <RequiredMark />
            </span>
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
          )}
          <Field label="My due date (only you see this)" required upper>
            <input type="date" name="myDueDate" required defaultValue={pick("myDueDate", base.myDueDate)} className={input} />
          </Field>
          <Field label="Event date (only you see this)" upper>
            <input type="date" name="eventDate" defaultValue={pick("eventDate", base.eventDate ?? "")} className={input} />
          </Field>
          <div>
            <Field label="Karigar due date (master sees this)" required upper>
              <input
                type="date"
                name="karigarDueDate"
                required
                defaultValue={pick("karigarDueDate", base.karigarDueDate)}
                className={`${input} ${late > 0 ? "!border-bad !bg-bad-soft" : ""}`}
              />
            </Field>
            {late > 0 && (
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-bad">
                <Icon name="alert" className="h-4 w-4" />
                Overdue by {late} {late === 1 ? "day" : "days"}
              </p>
            )}
          </div>
          <Field label="Customer phone (the master never sees this)" upper>
            <input type="tel" name="customerPhone" defaultValue={pick("customerPhone", base.customerPhone ?? "")} maxLength={30} placeholder="713-555-0123" className={input} />
          </Field>
        </div>
        {/* what the paper Order Form has and the app does not: shown to the customer on the contract, never to a master */}
        <div className="mt-5 border-t border-rule pt-4">
          <input type="hidden" name="hasOrderForm" value="1" />
          <h3 className="text-base font-medium">For the customer&apos;s order form</h3>
          <p className="mb-3 text-sm text-muted">The customer sees these on the contract. The master never does.</p>
          <div className="grid grid-cols-1 gap-x-4 gap-y-4 md:grid-cols-2">
            {ORDER_FORM_FIELDS.map(([key, label, hint]) => (
              <Field key={key} label={label} upper>
                <input name={`of:${key}`} defaultValue={pick(`of:${key}`, base.orderForm?.[key] ?? "")} maxLength={200} placeholder={hint} className={input} />
              </Field>
            ))}
          </div>
        </div>
      </div>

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
        <section key={item.key} id={`item-${item.key}`} className={`${card} scroll-mt-20 border-2 !p-4`} style={{ borderColor: item.colour }}>
          {/* with more than two items the cards start closed, so the page stays short; the line under each name says where it is */}
          {/* a saved customer: an item with everything filled in starts closed, one with something still empty starts open; a new customer keeps the old rule */}
          <details open={desk || item.key === openItem || (orderId && item.progress && item.progress.total > 0 ? item.progress.filled < item.progress.total : allItems.length <= 2)} className="group">
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden" title="Tap to minimize or open">
              <div className="flex min-h-11 items-center gap-2">
                <span className="inline-block h-5 w-5 shrink-0 rounded-full" style={{ background: item.colour }} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-medium">{item.label}</h2>
                    {item.progress && item.progress.total > 0 && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${
                          item.progress.filled >= item.progress.total ? "bg-ok-soft text-ok" : "bg-[#FEF3C7] text-[#92400E]"
                        }`}
                      >
                        {item.progress.filled}/{item.progress.total}
                      </span>
                    )}
                  </span>
                  {orderId && base.customerName && (
                    <span className="block text-base text-muted">
                      {base.customerName}
                      {itemDesign(item.fields, item.values, base.designNumber) ? ` - Design: ${itemDesign(item.fields, item.values, base.designNumber)}` : ""}
                    </span>
                  )}
                  {item.summary && <span className="block text-base text-muted">{item.summary}</span>}
                  {item.fields.some(isDesignBox) && (
                    <label className="mt-1 flex min-h-9 w-fit cursor-pointer items-center gap-2 text-sm font-medium text-ink-2">
                      <input
                        type="checkbox"
                        name={`showDn:${item.key}`}
                        defaultChecked={`hasDn:${item.key}` in state.values ? `showDn:${item.key}` in state.values : !item.hideDesign}
                        className="toggle toggle-primary toggle-sm shrink-0"
                      />
                      Show design number on main screens
                    </label>
                  )}
                </span>
                {(() => {
                  // a saved customer: arrows to move the item up or down (they send to form="move-item-form" on the page) and the Remove cross
                  const at = orderId ? items.indexOf(item) : -1;
                  const up = at > 0;
                  const down = at >= 0 && at < items.length - 1;
                  const remove = Boolean(orderId && item.removable);
                  const arrow = "grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-paper-3";
                  return (
                    <>
                      {(up || down || remove) && (
                        <span className="ml-auto flex shrink-0 items-center">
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
                        </span>
                      )}
                      <Icon name="chevron" className={`${up || down || remove ? "" : "ml-auto "}h-5 w-5 shrink-0 transition-transform group-open:rotate-180`} />
                    </>
                  );
                })()}
              </div>
              {item.facts && item.facts.length > 0 && (
                <div className="-mx-4 mt-2 flex flex-wrap gap-x-4 gap-y-1 rounded-b-2xl group-open:hidden border-t border-rule bg-paper-3/60 px-4 py-2 text-sm text-ink-2">
                  {item.facts.map((f) => (
                    <span key={f.label}>
                      {f.label}: <b className="font-medium text-ink">{f.value}</b>
                    </span>
                  ))}
                </div>
              )}
            </summary>
            <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
              <input type="hidden" name="itemKey" value={item.key} />
              {item.templateId ? <input type="hidden" name={`t:${item.key}`} value={item.templateId} /> : null}
              <input type="hidden" name={`l:${item.key}`} value={item.label} />
              {item.fields.some(isDesignBox) && <input type="hidden" name={`hasDn:${item.key}`} value="1" />}
              {orderId && item.photos && (
                <div className="sm:col-span-2">
                  <FieldProgress
                    fields={item.fields}
                    values={item.values}
                    pictureKeys={item.photos.map((p) => p.fieldKey)}
                  />
                </div>
              )}
              {orderId && item.extra && <div className="sm:col-span-2">{item.extra}</div>}
              {item.fields.length === 0 && <p className="sm:col-span-2">This item has no fields yet.</p>}
              {desk && item.fields.length > 0 && !item.fields.some(deskField) && (
                <p className="text-muted sm:col-span-2">This item has no design number or picture box. Fill in the rest later on the customer&apos;s page.</p>
              )}
              {/* a second item of the same kind: take the first one's values, then change what differs */}
              {!desk && allItems.some((o) => o.key !== item.key && sameForm(o.fields, item.fields)) && (
                <div className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 sm:col-span-2 ${copyOf(item.key) && !copying && copyError !== item.key ? "border-ok/30 bg-ok-soft" : "border-accent/25 bg-accent-soft/40"}`}>
                  <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white ${copyOf(item.key) ? "text-ok" : "text-accent-deep"}`}>
                    <Icon name={copyOf(item.key) ? "check" : "copy"} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="text-base font-medium leading-tight">Copy from another item</p>
                    <p role="status" className="text-sm text-muted">
                      {copying
                        ? "Copying..."
                        : copyError === item.key
                          ? "Some pictures could not be copied. Press the button again."
                          : copyOf(item.key)
                            ? `Copied${copyOf(item.key)!.pictures ? ` with ${copyOf(item.key)!.pictures} picture${copyOf(item.key)!.pictures === 1 ? "" : "s"}` : ""}. Change what differs, then save.`
                            : "Design number and reference pictures are not copied."}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {allItems
                      .filter((o) => o.key !== item.key && sameForm(o.fields, item.fields))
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
                  <div key={`${f.key}:${copy?.n ?? 0}`} id={`f-${item.key}-${f.key}`} className={`scroll-mt-24 flex flex-col ${isWideField(f) ? "sm:col-span-2" : ""} has-[img]:sm:col-span-2`}>
                    {noteFieldKeys(item.fields).has(f.key) && (
                      <input
                        name={`${name}__note`}
                        defaultValue={copy ? copy.values[noteKey(f.key)] : pick(`${name}__note`, item.values[noteKey(f.key)])}
                        maxLength={40}
                        placeholder="Small note under it, for example Add 1 inch"
                        aria-label={`Small note for ${f.label}`}
                        className={`${input} order-last mt-1 !min-h-9 text-sm`}
                      />
                    )}
                    <FieldRow
                      f={f}
                      name={name}
                      value={copy ? (copy.values[f.key] ?? "") : pick(name, item.values[f.key])}
                      compact
                      bigPictures={desk}
                      designs={designs}
                      designPick={f.type === "designnumber" ? { now: pick(`dsg:${item.key}`, item.designId ? String(item.designId) : ""), saved: item.designId ? String(item.designId) : "", photos: item.designPhotoIds ?? [], section: sectionOfGroup(item.group) } : undefined}
                      missing={state.missingKeys.includes(`${item.key}:${f.key}`)}
                      saved={orderId && item.photos ? { itemId: Number(item.key), photos } : undefined}
                    />
                    {state.lengthKeys?.includes(`${item.key}:${f.key}`) && (
                      <p role="alert" className="order-last mt-1 text-sm font-medium text-bad">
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

      {!formId && <NotePictures defaultValue={pick("details", base.details)} />}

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
      {state.lengths && state.lengths.length > 0 && (
        <div role="alert" className="alert alert-warning block space-y-3 border-2">
          <p className="text-lg font-medium">Check the lengths:</p>
          <ul className="list-disc pl-6 text-lg">
            {state.lengths.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          <p className="text-base">Nothing was saved yet. Fix them, or press the button again to save anyway.</p>
        </div>
      )}

      {!formId && desk && (
        <div className="space-y-2">
          <button type="submit" name="intent" value="contract" disabled={pending} className={`${btnPrimary} w-full sm:w-auto`}>
            {pending ? "Saving..." : "Save and go to Contracts"}
          </button>
          <p className="text-sm text-muted">It is saved as a draft and shown on the review page for the customer to sign.</p>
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
