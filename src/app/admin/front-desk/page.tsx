import Link from "next/link";
import { AskFirst } from "@/components/AskFirst";
import { Icon } from "@/components/Icon";
import { CopyLink } from "@/components/CopyLink";
import { SearchBox } from "@/components/SearchBox";
import { OrderEditor } from "@/components/OrderEditor";
import { EmptyState, Notice, PageHeader, btnDanger, btnPrimary, btnSecondary, card, fmtDate, input } from "@/components/ui";
import { APP_URL } from "@/lib/config";
import { deskName, deskToken, listDeskCustomers } from "@/lib/desk";
import { bodyFormFor, deskBody, deskDraftId } from "@/lib/body-measure-settings";
import { cleanQuery, matchesQuery } from "@/lib/list-search";
import { listMasters } from "@/lib/masters";
import { saveOrderAction } from "../actions";
import { orderNo } from "@/lib/order-no";
import { getOrder } from "@/lib/orders";
import { posConnected } from "@/lib/salesplay";
import { deleteDeskCustomerAction, editDeskCustomerAction, newDeskLinkAction, sendToPosAction } from "./actions";

const NOTES: Record<string, { tone: "success" | "error"; text: string }> = {
  "new-link": { tone: "success", text: "New link made. Open it on the tablet; the old one no longer works." },
  edited: { tone: "success", text: "Details saved." },
  deleted: { tone: "success", text: "Sign-in deleted." },
  "in-use": { tone: "error", text: "A customer was started from this sign-in, so it is kept." },
  "pos-sent": { tone: "success", text: "Sent to the POS." },
  "pos-error": { tone: "error", text: "The POS did not take it. The reason is on the card." },
  "pos-off": { tone: "error", text: "The POS is not connected yet." },
  "pos-not-found": { tone: "error", text: "That sign-in was not found." },
};

export default async function FrontDesk({ searchParams }: { searchParams: Promise<{ q?: string; note?: string; start?: string; edit?: string; err?: string; made?: string; upd?: string }> }) {
  const { q: rawQ, note, start: rawStart, edit: rawEdit, err, made, upd } = await searchParams;
  const q = cleanQuery(rawQ);
  const all = listDeskCustomers();
  const rows = all.filter((r) => matchesQuery(q, { text: [deskName(r), r.email, r.phone], orderNumbers: r.orders.map((o) => o.orderNumber) }));
  const link = `${APP_URL}/desk/${deskToken()}`;
  const said = note ? NOTES[note] : undefined;
  const pos = posConnected();
  const madeOrder = made ? getOrder(Number(made)) : null; // just saved from the form here
  // "Start customer" opens the customer form inside that sign-in's card (?start=ID), so the office stays on this page
  const start = rows.find((r) => r.id === Number(rawStart)) ?? null;
  // the form starts with the body measurements saved last for this person, so they are not typed again
  const startDraft = start ? (start.orders.find((o) => o.id === deskDraftId(start.id)) ?? null) : null; // saving changes this customer
  const bodyForm = bodyFormFor(start ? deskBody(start.id) : null);
  const masters = start ? listMasters().filter((m) => m.active) : [];
  const keep = (extra: Record<string, string>) => {
    const p = new URLSearchParams(extra);
    if (q) p.set("q", q);
    return `/admin/front-desk${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader icon="clipboard" title="Front desk" sub="People who signed in on the counter tablet." />
      {!pos && <p className="text-sm text-muted">POS not connected: sign-ins are saved here only.</p>}
      {said && <Notice tone={said.tone}>{said.text}</Notice>}
      {madeOrder && (
        <Notice tone="success">
          Customer {orderNo(madeOrder.orderNumber, madeOrder.createdAt)} {upd ? "updated" : "saved"} for {madeOrder.customerName}.{" "}
          <Link href={`/admin/orders/${madeOrder.id}`} className="link font-medium">
            Open the customer
          </Link>
        </Notice>
      )}

      {/* with a customer form open, the page shows only that sign-in and its form */}
      {!start && (
      <section className={`${card} space-y-3`}>
        <div>
          <h2 className="text-xl font-medium">Tablet link</h2>
          <p className="text-sm text-muted">Open this on the counter tablet. It shows only the sign-in form.</p>
        </div>
        <CopyLink link={link} />
        <div className="flex flex-wrap gap-2">
          <a href={link} target="_blank" rel="noreferrer" className={btnSecondary}>
            Open the form
          </a>
          <AskFirst label="New link" question="Make a new link? The old one stops working on the tablet." className={btnSecondary}>
            <form action={newDeskLinkAction}>
              <button className={btnPrimary}>Yes, new link</button>
            </form>
          </AskFirst>
        </div>
      </section>
      )}

      {all.length > 0 && !start && <SearchBox q={q} placeholder="Search name, email, phone or order number" />}

      {all.length === 0 ? (
        <EmptyState title="Nobody has signed in yet">Open the tablet link and save the first one.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState title="Nothing found">Try another name, email or number.</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {(start ? [start] : rows).map((r) => {
            const editing = Number(rawEdit) === r.id;
            return (
            <li key={r.id} id={`desk-${r.id}`} className={`${card} scroll-mt-4 overflow-hidden !p-0 ${start?.id === r.id ? "xl:col-span-2" : ""}`}>
              {/* who it is: initial tile, name, when, and the permission to contact */}
              <div className="flex flex-wrap items-center gap-3 border-b border-rule/70 bg-accent-soft/50 px-4 py-3 sm:px-5">
                <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent text-xl font-semibold uppercase text-white">
                  {deskName(r).charAt(0) || "?"}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="max-w-none break-words text-xl font-semibold leading-tight">{deskName(r)}</h2>
                  <p className="text-sm text-muted">Signed in {fmtDate(r.createdAt)}</p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${r.consent ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`}
                  title={r.consentText}
                >
                  <Icon name={r.consent ? "check" : "close"} className="h-4 w-4 text-current" />
                  {r.consent ? "May contact" : "Do not contact"}
                </span>
              </div>

              <div className="space-y-4 p-4 sm:p-5">
              {editing ? (
                <form action={editDeskCustomerAction} className="space-y-3 rounded-2xl border border-accent/30 bg-paper-3/50 p-4">
                  <input type="hidden" name="id" value={r.id} />
                  <p className="flex items-center gap-2 text-base font-semibold">
                    <Icon name="pencil" className="h-5 w-5" />
                    Edit details
                  </p>
                  {err && <Notice tone="error">{err}</Notice>}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-sm font-medium">First name</span>
                      <input name="firstName" defaultValue={r.firstName} required maxLength={60} className={input} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-medium">Last name</span>
                      <input name="lastName" defaultValue={r.lastName} required maxLength={60} className={input} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-medium">Email</span>
                      <input name="email" type="email" defaultValue={r.email} maxLength={120} className={input} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-medium">Phone</span>
                      <input name="phone" type="tel" defaultValue={r.phone} required maxLength={30} className={input} />
                      <span className="mt-1 block text-sm text-muted">A 10-digit US number.</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button className={btnPrimary}>Save details</button>
                    <Link href={`${keep({})}#desk-${r.id}`} className={btnSecondary}>
                      Cancel
                    </Link>
                  </div>
                </form>
              ) : (
                <dl className={`grid grid-cols-1 gap-3 ${start?.id === r.id ? "sm:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2"}`}>
                  {(
                    [
                      { icon: "mail", label: "Email", value: r.email, href: r.email ? `mailto:${r.email}` : "" },
                      { icon: "phone", label: "Phone", value: r.phone, href: r.phone ? `tel:${r.phone}` : "" },
                    ] as const
                  ).map((d) => (
                    <div key={d.label} className="flex min-w-0 items-center gap-3 rounded-2xl border border-rule bg-paper-2 px-3.5 py-3">
                      <span className="ic-tile grid h-10 w-10 shrink-0 place-items-center rounded-xl">
                        <Icon name={d.icon} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{d.label}</dt>
                        <dd className="text-lg font-medium leading-snug [overflow-wrap:anywhere]">
                          {d.value ? (
                            <a href={d.href} className="hover:underline">
                              {d.value}
                            </a>
                          ) : (
                            <span className="text-muted">Not given</span>
                          )}
                        </dd>
                      </div>
                    </div>
                  ))}
                </dl>
              )}
              {r.orders.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-base">
                  <span className="text-sm font-semibold uppercase tracking-wider text-muted">{r.orders.length === 1 ? "Customer" : "Customers"}</span>
                  {r.orders.map((o) => (
                    <Link
                      key={o.id}
                      href={`/admin/orders/${o.id}`}
                      className="inline-flex min-h-9 items-center rounded-full border border-accent/30 bg-accent-soft px-3 text-sm font-semibold text-accent-deep hover:bg-accent hover:text-white"
                    >
                      {orderNo(o.orderNumber, o.createdAt)}
                    </Link>
                  ))}
                </div>
              )}
              {pos && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-base">
                  {r.posError ? (
                    <span className="rounded-full bg-bad-soft px-3 py-0.5 text-sm font-medium text-bad">Not in POS</span>
                  ) : r.posSyncedAt ? (
                    <span className="rounded-full bg-ok-soft px-3 py-0.5 text-sm font-medium text-ok">In POS</span>
                  ) : (
                    <span className="rounded-full bg-paper-3 px-3 py-0.5 text-sm font-medium">Not sent to POS yet</span>
                  )}
                  {r.posError ? <span className="text-sm text-bad">{r.posError}</span> : r.posSyncedAt ? <span className="text-sm text-muted">Sent {fmtDate(r.posSyncedAt)}</span> : null}
                  {!r.posError && r.posPoints && Number(r.posPoints) > 0 && <span className="text-sm">Store credit: ${r.posPoints}</span>}
                  <form action={sendToPosAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <button className="link min-h-9 text-sm font-medium">{r.posError ? "Try again" : r.posSyncedAt ? "Send again" : "Send to POS"}</button>
                  </form>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {start?.id !== r.id && (
                  <Link href={`${keep({ start: String(r.id) })}#desk-${r.id}`} className={btnPrimary}>
                    {deskDraftId(r.id) ? "Body measurements" : r.orders.length ? "Start another customer" : "Start customer"}
                  </Link>
                )}
                {!editing && (
                  <Link href={`${keep(start?.id === r.id ? { start: String(r.id), edit: String(r.id) } : { edit: String(r.id) })}#desk-${r.id}`} className={`${btnSecondary} gap-2`}>
                    <Icon name="pencil" className="h-4 w-4 text-current" />
                    Edit
                  </Link>
                )}
                {r.orders.length === 0 && (
                  <AskFirst label="Delete" question={`Delete the sign-in of ${deskName(r)}?`} className={btnSecondary}>
                    <form action={deleteDeskCustomerAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className={btnDanger}>Yes, delete</button>
                    </form>
                  </AskFirst>
                )}
              </div>
              {start?.id === r.id && (
                <div className="border-t border-rule pt-4">
                  {masters.length === 0 ? (
                    <p className="text-lg">
                      Add a master first.{" "}
                      <Link href="/admin/masters" className="link font-medium">
                        Go to Masters
                      </Link>
                    </p>
                  ) : (
                    <OrderEditor
                      desk
                      deskClose={keep({})}
                      deskSaveLabel={startDraft ? `Save changes to ${orderNo(startDraft.orderNumber, startDraft.createdAt)}` : undefined}
                      body={bodyForm}
                      base={{ customerName: deskName(r), customerPhone: r.phone, deskCustomerId: r.id }}
                      action={saveOrderAction}
                      masters={masters.map((m) => ({ id: m.id, name: m.name }))}
                      items={[]}
                      submitLabel="Save customer"
                    />
                  )}
                </div>
              )}
              </div>
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
