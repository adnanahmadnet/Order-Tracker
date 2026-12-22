import { orderNo } from "@/lib/order-no";
import { orderMasterNumbers } from "@/lib/master-number";
import { WhatsAppBar } from "@/components/WhatsAppNotice";
import { orderNotices } from "@/lib/notify";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listDesigns } from "@/lib/designs";
import { getDeskCustomer } from "@/lib/desk";
import { DeskContact } from "@/components/DeskContact";
import { ContractBox } from "@/components/ContractBox";
import { ArrivedBox } from "@/components/ArrivedBox";
import { arrivals, customerPhone } from "@/lib/arrived";
import { issues as receivingIssues } from "@/lib/receiving";
import { resolveIssueAction } from "@/app/admin/receiving/actions";
import { waLink } from "@/lib/whatsapp";
import { OrderEditor } from "@/components/OrderEditor";
import { getOrder, listItems } from "@/lib/orders";
import { assignedMasterIds } from "@/lib/assign";
import { referencePhotos } from "@/lib/stages";
import { orderShipments, shippableItems } from "@/lib/shipping";
import { listMasters } from "@/lib/masters";
import { pickerGroups } from "@/lib/templates";
import type { EditorItem } from "@/lib/editor-state";
import { commentsForItem } from "@/lib/body-measure";
import { consultationsOf } from "@/lib/studio";
import { StudioPanel } from "@/components/StudioPanel";
import { guessKind } from "@/lib/boutique-catalog";
import { kindOfItem } from "@/lib/templates";
import { bodyFormFor } from "@/lib/body-measure-settings";
import { listOrderFiles } from "@/lib/order-files";
import { listOrderVideos } from "@/lib/order-videos";
import { notePhotos } from "@/lib/order-notes";
import { NotePictures } from "@/components/NotePictures";
import { displayValue, fieldProgress, isDisplayOnly, missingFields } from "@/lib/items";
import { itemTrack } from "@/lib/track";
import type { FieldDef } from "@/db/schema";
import { AdminItemExtras, INSTRUCTION_FORM, NOTE_FORM, REFRESH_FORM, STEP_FORM } from "@/components/AdminItemExtras";
import { HistoryList } from "@/components/HistoryList";
import { orderHistory } from "@/lib/history";
import { remakeCount } from "@/lib/remake";
import { syncActiveItems } from "@/lib/item-sync";
import { RemakeBox } from "@/components/RemakeBox";
import { ADD_ITEM_FORM, AddItemBox } from "@/components/AddItemBox";
import { Icon } from "@/components/Icon";
import { AskFirst } from "@/components/AskFirst";
import { Notice, btnDanger, btnPrimary, btnSecondary, fmtDate } from "@/components/ui";
import { addItemAction, deleteDraftAction, instructionAction, moveItemAction, refreshItemAction, removeItemAction, reopenOrderAction, saveOrderAction, setStatusAction, stepAdminAction, stepNoteAction, takeBackItemAction } from "../../actions";

const REFRESH_ERRORS: Record<string, string> = {
  "remove-shipped": "That item was already sent, so it cannot be removed.",
  "remove-order-closed": "This customer is closed, so items cannot be removed.",
  "remove-not-found": "That item was not found.",
  "delete-refused": "Only a draft that was never sent can be deleted.",
  "refresh-no-category": "This customer's item was deleted, so it cannot be updated from it.",
  "refresh-closed": "A finished or cancelled customer cannot be updated.",
  "refresh-not-found": "That item was not found.",
  "remake-no-reason": "Write why it must be remade, then send it back again.",
  "remake-no-items": "Tick at least one item to remake.",
  "remake-cancelled": "A cancelled customer cannot be remade.",
  "remake-not-found": "That customer was not found.",
  "takeback-not-sent": "That item is not in a sent shipment any more.",
  "takeback-closed": "A cancelled or archived customer cannot take an item back.",
  "takeback-not-found": "That item was not found.",
};

const btnSmall = "inline-flex min-h-9 items-center rounded-full border border-rule px-3 text-sm font-medium hover:bg-paper-2";

/** "3 of 11 fields filled. Now: Stitching" for the closed card of an item. An item with every step finished and not sent yet says "Now: ready to ship". */
function itemSummary(i: { id: number; snapshot: { fields: FieldDef[] }; values: Record<string, string> }): string {
  const p = fieldProgress(i.snapshot.fields, i.values, referencePhotos(i.id).map((r) => r.fieldKey ?? ""));
  const now = itemTrack(i.id).find((s) => s.state === "current");
  const required = missingFields(i.snapshot.fields, i.values).length;
  const remade = remakeCount(i.id);
  return `${p.filled} of ${p.total} fields filled${required > 0 ? `. ${required} still empty` : ""}${now ? `. Now: ${now.label === "Shipped" ? "ready to ship" : now.label}` : ". All done"}${remade > 0 ? `. Remade ${remade} time${remade === 1 ? "" : "s"}` : ""}`;
}

/** Fields filled out of all fields, for the little chip on an item's card. */
function itemProgress(i: { id: number; snapshot: { fields: FieldDef[] }; values: Record<string, string> }) {
  return fieldProgress(i.snapshot.fields, i.values, referencePhotos(i.id).map((r) => r.fieldKey ?? ""));
}

/** A few key answers for the strip on an item's card: the measurements (numbers, or anything under a Measurements heading). */
function itemFacts(i: { snapshot: { fields: FieldDef[] }; values: Record<string, string> }): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  let measure = false;
  for (const f of i.snapshot.fields) {
    if (f.type === "heading") {
      measure = /measure/i.test(f.label);
      continue;
    }
    if (isDisplayOnly(f) || ["picture", "longtext", "color"].includes(f.type)) continue;
    const v = (i.values[f.key] ?? "").trim();
    if (v && (measure || f.type === "number")) out.push({ label: f.label, value: v });
  }
  return out.slice(0, 6);
}

export default async function EditOrder({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ updated?: string; removed?: string; e?: string; draft?: string; item?: string; takenBack?: string }>;
}) {
  const { updated, removed, e, draft, item: openItem, takenBack } = await searchParams;
  const order = getOrder(Number((await params).id));
  if (!order) notFound();
  const desk = order.deskCustomerId ? getDeskCustomer(order.deskCustomerId) : undefined; // the front desk sign-in it was started from
  // a customer that is behind its item (the item was changed) is brought up to date here, so nobody has to press a button
  const caughtUp = order.status === "active" ? syncActiveItems({ orderId: order.id }) : 0;
  const assigned = assignedMasterIds(order.id);
  const masters = listMasters().filter((m) => m.active || assigned.includes(m.id));
  const active = order.status === "active";
  const items = listItems(order.id);
  const shipments = orderShipments(order.id, "submitted");
  const sentItems = new Set(shippableItems(order.id).filter((x) => x.shippedIn !== null).map((x) => x.id));
  const editorItems: EditorItem[] = items.map((i) => ({
    key: String(i.id),
    label: i.label,
    colour: i.snapshot.colour,
    fields: i.snapshot.fields,
    values: i.values,
    hideDesign: i.hideDesign,
    typeName: i.snapshot.templateName,
    kind: kindOfItem(i.templateId, i.snapshot.templateName),
    bodyComments: commentsForItem(order.body, { label: i.label, typeName: i.snapshot.templateName, kind: kindOfItem(i.templateId, i.snapshot.templateName) }, (n) => guessKind(n)?.key ?? null),
    designId: i.designId,
    group: i.snapshot.path?.split(">")[0]?.trim(),
    designPhotoIds: referencePhotos(i.id).filter((r) => r.fromDesignId !== null).map((r) => r.id),
    removable: !sentItems.has(i.id),
    extra: <AdminItemExtras item={i} />,
    summary: itemSummary(i),
    progress: itemProgress(i),
    facts: itemFacts(i),
    photos: referencePhotos(i.id).map((r) => ({ id: r.id, fieldKey: r.fieldKey ?? "" })),
  }));
  // a returned shipment line came from a remake when the remake stamped the same moment on the item; else the office took it back
  const remadeAt = new Map(items.map((i) => [i.id, i.remadeAt?.getTime() ?? null]));
  const returnedWhy = (itemId: number, at: Date | null) => (at && remadeAt.get(itemId) === at.getTime() ? "sent back for a remake" : "taken back");
  const canTakeBack = order.status === "active" || order.status === "completed";
  const arrived = arrivals(order.id); // the sent items, each with when it reached the shop
  const found = receivingIssues(true).filter((x) => x.orderId === order.id); // differences the receiving employee found
  const phone = customerPhone(order);
  const history = orderHistory(order.id);
  const canRemake = order.status !== "cancelled" && !(order.status === "archived" && order.archivedFrom === "cancelled");
  const templates = pickerGroups().flatMap((g) => g.items.map((t) => ({ ...t, group: g.name })));

  return (
    <div className="space-y-6">
      <Link href={active ? "/admin/customers" : order.status === "archived" ? "/admin/archive?view=archived" : "/admin/archive"} className="link inline-flex min-h-11 items-center gap-2 text-base font-medium">
        <Icon name="arrow" className="h-4 w-4 rotate-180" /> {active ? "All customers" : order.status === "archived" ? "Archived" : "Finished"}
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-rule bg-paper-2 px-5 py-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="page-title normal-case">
            {orderNo(order.orderNumber, order.createdAt)} {order.customerName}
          </h1>
          {order.designNumber && <span className="rounded-lg bg-accent-soft px-2.5 py-1 text-sm font-medium text-accent-deep">{order.designNumber}</span>}
          {orderMasterNumbers(order.id).map((n) => (
            <span key={n.masterId} className="rounded-lg bg-paper-3 px-2.5 py-1 text-sm font-medium text-ink" title="The number this master sees for the order">
              {n.name}: his order {n.number}
            </span>
          ))}
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium capitalize ${
              order.status === "active" ? "bg-ok-soft text-ok" : order.status === "completed" ? "bg-accent-soft text-accent-deep" : "bg-bad-soft text-bad"
            }`}
          >
            <span aria-hidden className="h-2 w-2 rounded-full bg-current" />
            {order.status}
          </span>
        </div>
        <Link href={`/admin/orders/${order.id}/print`} className={btnSecondary}>
          <Icon name="note" className="h-4 w-4" /> Print / PDF
        </Link>
      </header>
      {/* what the studio app sent about this person (office only) */}
      {order.deskCustomerId ? <StudioPanel visits={consultationsOf([order.deskCustomerId])} /> : null}
      {active && !order.sentAt && (
        <Notice tone="warning">
          {draft ? "Saved as a draft. " : ""}This customer is a draft: the master cannot see it yet. Press Send to master when it is ready.
        </Notice>
      )}
      {active && order.sentAt && (
        <WhatsAppBar
          groups={[
            { short: "New order", notices: orderNotices("new", order.id) },
            { short: "Order changed", notices: orderNotices("updated", order.id) },
          ]}
        />
      )}
      {updated && <Notice tone="success">Updated from the item. The master will see it was changed.</Notice>}
      {caughtUp > 0 && <Notice tone="success">Brought up to date with the latest form and steps. Your entries are kept. Check any new fields.</Notice>}
      {removed && <Notice tone="success">The item was removed.</Notice>}
      {takenBack && <Notice tone="success">The item was taken back. It is in the master&apos;s cart again.</Notice>}
      {e && REFRESH_ERRORS[e] && <Notice tone="error">{REFRESH_ERRORS[e]}</Notice>}
      {shipments.length > 0 && (
        <div className="space-y-1 panel text-base">
          <b>Shipments</b>
          {shipments.map((sh) => (
            <div key={sh.id} className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span>{fmtDate(sh.submittedAt)}:</span>
              {sh.items.map((i) => (
                <span key={i.itemId} className="inline-flex flex-wrap items-center gap-2">
                  {i.returned ? `${i.label} (${returnedWhy(i.itemId, i.returnedAt)})` : i.label}
                  {!i.returned && canTakeBack && (
                    <AskFirst label="Take back" question={`Take ${i.label} back? It returns to the master's cart.`} className={btnSmall}>
                      <form action={takeBackItemAction}>
                        <input type="hidden" name="orderId" value={order.id} />
                        <input type="hidden" name="itemId" value={i.itemId} />
                        <button className={btnPrimary}>Yes, take it back</button>
                      </form>
                    </AskFirst>
                  )}
                </span>
              ))}
              {sh.billPhotoId && (
                <a href={`/api/admin/photos/${sh.billPhotoId}`} target="_blank" rel="noreferrer" className="link">
                  Open bill
                </a>
              )}
            </div>
          ))}
        </div>
      )}
      {arrived.length > 0 && (
        <ArrivedBox orderId={order.id} customerName={order.customerName} arrivals={arrived} waBase={waLink(phone, "")} phone={phone} mayContact={desk ? desk.consent : null} />
      )}
      {found.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-bad/40 bg-bad-soft p-4">
          <h2 className="text-lg font-semibold">Issues raised when it arrived</h2>
          <ul className="space-y-2">
            {found.map((x) => (
              <li key={x.checkId} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <p className="min-w-0 flex-1 text-base">
                  {x.missing ? (
                    <>
                      <b><bdi>{x.item}</bdi></b>: <b className="text-bad">not in the box</b> (sent by the master, not found when it arrived)
                    </>
                  ) : (
                    <>
                      <b><bdi>{x.item}</bdi></b>, <bdi>{x.label}</bdi>: ordered <b>{x.ordered}</b>
                      {x.received && <>, received <b className="text-bad">{x.received}</b></>}
                    </>
                  )}
                  {x.note && <span className="block whitespace-pre-wrap text-bad">&ldquo;<bdi>{x.note}</bdi>&rdquo;</span>}
                </p>
                <form action={resolveIssueAction}>
                  <input type="hidden" name="checkId" value={x.checkId} />
                  <input type="hidden" name="on" value="1" />
                  <input type="hidden" name="back" value={`/admin/orders/${order.id}`} />
                  <button className="btn btn-quiet min-h-10 px-4">Dealt with</button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* Remake items and History side by side (one under the other on a phone) */}
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        {canRemake && (
          <RemakeBox orderId={order.id} items={items.map((i) => ({ id: i.id, label: i.label, sent: sentItems.has(i.id), times: remakeCount(i.id) }))} />
        )}
        <details className={`group rounded-2xl border border-rule bg-paper-2 shadow-sm ${canRemake ? "" : "md:col-span-2"}`}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-5 py-3 text-base font-medium [&::-webkit-details-marker]:hidden">
            <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-deep">
              <Icon name="clock" className="h-5 w-5" />
            </span>
            <span className="flex-1">
              History
              <span className="block text-sm font-normal text-muted">Everything that happened on this customer</span>
            </span>
            <span className="rounded-full bg-paper-3 px-3 text-base">{history.length}</span>
            <Icon name="chevron" className="h-4 w-4 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-2 border-t border-rule px-5 py-4">
            <HistoryList lines={history} />
          </div>
        </details>
      </div>
      {order.masterEditedAt && (
        <div role="status" className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-accent to-[#7C3AED] px-5 py-4 text-white shadow-sm">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/20">
            <Icon name="info" className="h-5 w-5" />
          </span>
          <p className="text-base">
            <b className="font-medium">The master added information on {fmtDate(order.masterEditedAt)}.</b>
            <span className="block text-white/85">See it in the fields below.</span>
          </p>
        </div>
      )}
      <p className="flex items-center gap-2 text-sm text-muted">
        <Icon name="clock" className="h-4 w-4 shrink-0" />
        {!order.sentAt
          ? "Not sent to the master yet."
          : order.masterSeenAt
          ? `Master first opened it ${fmtDate(order.masterSeenAt)}; last ${fmtDate(order.masterLastSeenAt)}.`
          : "Master has not opened it yet."}
        {order.confirmedAt ? ` Confirmed he has seen it on ${fmtDate(order.confirmedAt)}.` : " Has not confirmed yet."}
      </p>

      {desk && <DeskContact contact={desk} />}
      <ContractBox orderId={order.id} canShow={order.status !== "cancelled" && order.status !== "archived"} />

      {active ? (
        <>
          <OrderEditor
            body={bodyFormFor(order.body)}
            openItem={openItem} // came from a design number on the Customers list: that item opens and is scrolled to
            action={saveOrderAction}
            masters={masters.map((m) => ({ id: m.id, name: m.name }))}
            base={{ ...order, customerPhone: phone, masterIds: assigned }}
            items={editorItems}
            orderId={order.id}
            submitLabel="Save changes"
            formId="order-form"
            designs={listDesigns({ activeOnly: true })}
            pdfs={listOrderFiles(order.id).map((p) => ({ id: p.id, name: p.name, bytes: p.bytes }))}
            videos={listOrderVideos(order.id).map((v) => ({ id: v.id, name: v.name, bytes: v.bytes }))}
            afterMasters={<AddItemBox orderId={order.id} options={templates.map((t) => ({ templateId: t.templateId, label: `${t.group} > ${t.name}` }))} />}
          />


          {/* last on the page, but part of the customer form above (form="order-form"), so Save changes saves it */}
          <NotePictures orderId={order.id} saved={notePhotos(order.id)} form="order-form" defaultValue={order.details} />

          {/* the controls of "Add another item" sit in the form above, under the masters, and send to this empty form */}
          <form id={ADD_ITEM_FORM} action={addItemAction} />
          {/* the Remove buttons sit inside each item above and send to this form */}
          {/* the step and update buttons inside each item send to these two */}
          <form id={STEP_FORM} action={stepAdminAction}>
            <input type="hidden" name="orderId" value={order.id} />
          </form>
          <form id={NOTE_FORM} action={stepNoteAction}>
            <input type="hidden" name="orderId" value={order.id} />
          </form>
          <form id={INSTRUCTION_FORM} action={instructionAction}>
            <input type="hidden" name="orderId" value={order.id} />
          </form>
          <form id={REFRESH_FORM} action={refreshItemAction}>
            <input type="hidden" name="orderId" value={order.id} />
          </form>
          <form id="remove-item-form" action={removeItemAction}>
            <input type="hidden" name="orderId" value={order.id} />
          </form>
          {/* the up and down arrows on each item's card send to this form */}
          <form id="move-item-form" action={moveItemAction}>
            <input type="hidden" name="orderId" value={order.id} />
          </form>

          <div className="flex flex-wrap gap-3">
            {order.sentAt ? (
              <button type="submit" form="order-form" className={btnPrimary}>
                Save changes
              </button>
            ) : (
              <>
                <button type="submit" form="order-form" name="intent" value="draft" className={btnSecondary}>
                  Save draft
                </button>
                <button type="submit" form="order-form" name="intent" value="send" className={btnPrimary}>
                  Send to master
                </button>
                <AskFirst label="Delete this draft" question="Delete this draft? Its items, pictures, PDFs and videos go too. This cannot be undone." className={btnDanger}>
                  <form action={deleteDraftAction}>
                    <input type="hidden" name="id" value={order.id} />
                    <button className={btnDanger}>Yes, delete it</button>
                  </form>
                </AskFirst>
              </>
            )}
            <AskFirst label="Mark complete" question="Mark this customer complete? You can make it active again later." className={btnPrimary}>
              <form action={setStatusAction}>
                <input type="hidden" name="id" value={order.id} />
                <input type="hidden" name="status" value="completed" />
                <button className={btnPrimary}>Yes, mark complete</button>
              </form>
            </AskFirst>
            <AskFirst label="Cancel order" question="Cancel this customer? The master sees it as cancelled." className={btnDanger}>
              <form action={setStatusAction}>
                <input type="hidden" name="id" value={order.id} />
                <input type="hidden" name="status" value="cancelled" />
                <button className={btnDanger}>Yes, cancel it</button>
              </form>
            </AskFirst>
          </div>
        </>
      ) : (
        <div className="space-y-4 text-base">
          <div className="panel grid grid-cols-1 gap-3 sm:grid-cols-3">
            <p>
              <span className="block text-muted">Customer</span>
              <b className="text-lg">{order.customerName}</b>
            </p>
            <p>
              <span className="block text-muted">My due date</span>
              <b className="text-lg">{order.myDueDate || "Not set"}</b>
            </p>
            {order.eventDate && (
              <p>
                <span className="block text-muted">Event date</span>
                <b className="text-lg">{order.eventDate}</b>
              </p>
            )}
            <p>
              <span className="block text-muted">Karigar due date</span>
              <b className="text-lg">{order.karigarDueDate || "Not set"}</b>
            </p>
          </div>
          {items.map((i) => (
            <div key={i.id} className="panel">
              <b className="text-lg">{i.label}</b>
              {i.snapshot.fields.map((f) => {
                const v = displayValue(f, i.values[f.key]);
                return v ? (
                  <p key={f.key}>
                    {f.label}: {v}
                  </p>
                ) : null;
              })}
            </div>
          ))}
          <p className="whitespace-pre-wrap">{order.details}</p>
          <div className="flex flex-wrap gap-2">
            {notePhotos(order.id).map((p) => (
              <a key={p.id} href={`/api/admin/photos/${p.id}`} target="_blank" rel="noreferrer" className="block h-20 w-20 overflow-hidden rounded-xl border border-rule">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/admin/photos/${p.id}?thumb=1`} alt="Picture under the notes" className="h-full w-full object-cover" />
              </a>
            ))}
          </div>
          {order.status !== "archived" && (
            <div className="flex flex-wrap gap-3">
              <form action={setStatusAction}>
                <input type="hidden" name="id" value={order.id} />
                <input type="hidden" name="status" value="archived" />
                <button className={btnSecondary}>Archive</button>
              </form>
              <form action={reopenOrderAction}>
                <input type="hidden" name="id" value={order.id} />
                <button className={btnSecondary}>Make active again</button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
