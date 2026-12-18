import Link from "next/link";
import { AskFirst } from "@/components/AskFirst";
import { CopyLink } from "@/components/CopyLink";
import { SearchBox } from "@/components/SearchBox";
import { OrderEditor } from "@/components/OrderEditor";
import { EmptyState, Notice, PageHeader, btnDanger, btnPrimary, btnSecondary, card, fmtDate } from "@/components/ui";
import { APP_URL } from "@/lib/config";
import { deskName, deskToken, listDeskCustomers } from "@/lib/desk";
import { listDesigns } from "@/lib/designs";
import { cleanQuery, matchesQuery } from "@/lib/list-search";
import { listMasters } from "@/lib/masters";
import { newCustomerPicker } from "@/lib/picker";
import { saveOrderAction } from "../actions";
import { orderNo } from "@/lib/order-no";
import { posConnected } from "@/lib/salesplay";
import { deleteDeskCustomerAction, newDeskLinkAction, sendToPosAction } from "./actions";

const NOTES: Record<string, { tone: "success" | "error"; text: string }> = {
  "new-link": { tone: "success", text: "New link made. Open it on the tablet; the old one no longer works." },
  deleted: { tone: "success", text: "Sign-in deleted." },
  "in-use": { tone: "error", text: "A customer was started from this sign-in, so it is kept." },
  "pos-sent": { tone: "success", text: "Sent to the POS." },
  "pos-error": { tone: "error", text: "The POS did not take it. The reason is on the card." },
  "pos-off": { tone: "error", text: "The POS is not connected yet." },
  "pos-not-found": { tone: "error", text: "That sign-in was not found." },
};

export default async function FrontDesk({ searchParams }: { searchParams: Promise<{ q?: string; note?: string; start?: string }> }) {
  const { q: rawQ, note, start: rawStart } = await searchParams;
  const q = cleanQuery(rawQ);
  const all = listDeskCustomers();
  const rows = all.filter((r) => matchesQuery(q, { text: [deskName(r), r.email, r.phone], orderNumbers: r.orders.map((o) => o.orderNumber) }));
  const link = `${APP_URL}/desk/${deskToken()}`;
  const said = note ? NOTES[note] : undefined;
  const pos = posConnected();
  // "Start customer" opens the customer form inside that sign-in's card (?start=ID), so the office stays on this page
  const start = rows.find((r) => r.id === Number(rawStart)) ?? null;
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
          {(start ? [start] : rows).map((r) => (
            <li key={r.id} id={`desk-${r.id}`} className={`${card} scroll-mt-4 space-y-3 ${start?.id === r.id ? "xl:col-span-2" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="break-words text-xl font-medium">{deskName(r)}</h2>
                  <p className="text-sm text-muted">Signed in {fmtDate(r.createdAt)}</p>
                </div>
                <span className={`rounded-lg px-2 py-0.5 text-sm font-medium ${r.consent ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`} title={r.consentText}>
                  {r.consent ? "May contact: Yes" : "May contact: No"}
                </span>
              </div>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-base sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted">Email</dt>
                  <dd className="break-words">{r.email || "Not given"}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted">Phone</dt>
                  <dd className="break-words">{r.phone || "Not given"}</dd>
                </div>
              </dl>
              {r.orders.length > 0 && (
                <p className="flex flex-wrap items-center gap-2 text-base">
                  <span className="text-muted">Customer:</span>
                  {r.orders.map((o) => (
                    <Link key={o.id} href={`/admin/orders/${o.id}`} className="link font-medium">
                      {orderNo(o.orderNumber, o.createdAt)}
                    </Link>
                  ))}
                </p>
              )}
              {pos && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-base">
                  {r.posError ? (
                    <span className="rounded-lg bg-bad-soft px-2 py-0.5 text-sm font-medium text-bad">Not in POS</span>
                  ) : r.posSyncedAt ? (
                    <span className="rounded-lg bg-ok-soft px-2 py-0.5 text-sm font-medium text-ok">In POS</span>
                  ) : (
                    <span className="rounded-lg bg-paper-3 px-2 py-0.5 text-sm font-medium">Not sent to POS yet</span>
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
                {start?.id === r.id ? (
                  <Link href={keep({})} className={btnSecondary}>
                    Close the form
                  </Link>
                ) : (
                  <Link href={`${keep({ start: String(r.id) })}#desk-${r.id}`} className={btnPrimary}>
                    {r.orders.length ? "Start another customer" : "Start customer"}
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
                      base={{ customerName: deskName(r), customerPhone: r.phone, deskCustomerId: r.id }}
                      action={saveOrderAction}
                      masters={masters.map((m) => ({ id: m.id, name: m.name }))}
                      items={[]}
                      submitLabel="Save customer"
                      designs={listDesigns({ activeOnly: true })}
                      picker={newCustomerPicker()}
                    />
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
