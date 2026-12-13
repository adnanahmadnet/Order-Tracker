import { DesignChips } from "@/components/DesignChips";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PinForm } from "@/components/PinForm";
import { TitleIcon, btnPrimary, fmtDay } from "@/components/ui";
import { linkState, requireMaster } from "@/lib/master-session";
import { markSeen, masterItems, masterOrder } from "@/lib/orders";
import { withOrderNumber } from "@/lib/order-number-field";
import { notePhotos } from "@/lib/order-notes";
import { MasterStages } from "@/components/MasterStages";
import { MasterItemFields } from "@/components/MasterItemFields";
import { StageTrack } from "@/components/StageTrack";
import { DesignPictures } from "@/components/DesignPictures";
import { designBoxKeys, designFieldKeys, itemDesign, orderDesigns } from "@/lib/items";
import { itemTrack } from "@/lib/track";
import { completeOrderAction, confirmOrderAction } from "../../../actions";
import { HistoryList } from "@/components/HistoryList";
import { orderHistory } from "@/lib/history";
import { Icon } from "@/components/Icon";
import { stepIconName } from "@/lib/step-icon";
import { listOrderFiles } from "@/lib/order-files";
import { listOrderVideos } from "@/lib/order-videos";
import { cartCandidates } from "@/lib/shipping";
import { remakeCount } from "@/lib/remake";
import { itemStatesOfOrder, itemStatesSummary } from "@/lib/item-search";

export default async function MasterOrder({
  params,
  searchParams,
}: {
  params: Promise<{ token: string; id: string }>;
  searchParams: Promise<{ e?: string; saved?: string; noted?: string; item?: string }>;
}) {
  const { token, id } = await params;
  const { e, saved, noted, item: openItem } = await searchParams; // item: came from a design number

  const state = await linkState(token);
  if (state === "invalid") return <p className="text-xl">This link is not valid. Ask the office for a new link.</p>;
  if (state === "need-pin") return <PinForm token={token} />;

  const master = (await requireMaster(token))!;
  const order = masterOrder(master.id, Number(id));
  if (!order) notFound();
  markSeen(master.id, order.id);
  const items = masterItems(order.id);
  const notePics = notePhotos(order.id);
  const states = itemStatesOfOrder(order.id);
  const readyItems = new Set(cartCandidates(master.id).map((c) => c.itemId)); // finished items that can go in the cart
  const history = orderHistory(order.id);

  // "Design: ..." as on the home card; without a number, the first filled field whose name starts with Design. Items
  // the office switched off are left out
  const designs = orderDesigns(items, order.designNumber);
  const design = items
    .filter((it) => !it.hideDesign)
    .flatMap((it) => it.snapshot.fields.filter((f) => /^design/i.test(f.label) && f.type !== "picture").map((f) => it.values[f.key]))
    .find((v) => v && v.trim());
  const today = new Date();
  const [dy, dm, dd] = order.karigarDueDate.split("-").map(Number);
  const daysLeft = Math.round((new Date(dy, dm - 1, dd).getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86_400_000);

  const orderPdfs = listOrderFiles(order.id);
  const orderVideos = listOrderVideos(order.id);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <Link href={`/m/${token}`} className="link inline-flex min-h-12 items-center gap-2 text-lg font-medium">
        <Icon name="arrow" className="h-4 w-4 rotate-180 rtl:rotate-0" /> Back
      </Link>
      <section className="panel space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-3">
            <TitleIcon name="note" />
            <h1 className="page-title normal-case">Order #{order.orderNumber}</h1>
          </div>
          {order.status !== "active" && (
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-base font-medium ${
                order.status === "completed" ? "border-accent/30 bg-accent-soft text-accent-deep" : "border-bad/30 bg-bad-soft text-bad"
              }`}
            >
              <Icon name="check" className="h-4 w-4" />
              {order.status === "completed" ? "Completed" : "Cancelled"}
            </span>
          )}
        </div>

        <dl className="space-y-1.5 border-t border-rule pt-4 text-xl">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted">Customer</dt>
            <dd className="text-end font-medium">
              <bdi translate="no">{order.customerName}</bdi>
            </dd>
          </div>
          {(designs.length > 0 || design) && (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">Design</dt>
              <dd className="flex min-w-0 justify-end text-end font-medium">
                {designs.length > 0 ? <DesignChips href={`/m/${token}/orders/${order.id}`} designs={designs} master /> : <bdi translate="no">{design}</bdi>}
              </dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted">Due date</dt>
            <dd className="text-end font-medium">{fmtDay(order.karigarDueDate)}</dd>
          </div>
        </dl>

        {order.status === "active" && (
          <span
            className={`inline-flex items-center gap-2.5 rounded-full border px-5 py-2.5 text-2xl font-medium ${
              daysLeft <= 0 ? "border-bad/30 bg-bad-soft text-bad" : daysLeft <= 3 ? "border-ok/30 bg-ok-soft text-ok" : "border-cloth/30 bg-cool-soft text-cloth"
            }`}
          >
            <Icon name="clock" className="h-7 w-7" />
            {daysLeft < 0 ? `Late by ${-daysLeft} ${daysLeft === -1 ? "day" : "days"}` : daysLeft === 0 ? "Due today" : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`}
          </span>
        )}

        {states.length > 0 && (
          <div className="space-y-2 border-t border-rule pt-4">
            <p className="text-lg font-medium">{itemStatesSummary(states)}</p>
            <ul className="space-y-2">
              {states.map((it) => (
                <li key={it.itemId} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-rule bg-paper-3/60 px-3 py-2 text-lg">
                  <span className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: it.colour }} />
                  <span className="flex-1 font-medium">{it.label}</span>
                  {it.state === "sent" && <span className="rounded-full bg-cool-soft px-3 py-0.5 text-base font-medium text-cloth">Sent</span>}
                  {it.state === "ready" && (
                    <Link href={`/m/${token}/cart`} className="rounded-full bg-ok-soft px-3 py-0.5 text-base font-medium text-ok">
                      Finished, in your cart
                    </Link>
                  )}
                  {it.state === "making" && <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-0.5 text-base font-medium text-[#92400E]">{it.stage && stepIconName(it.stage) ? <Icon name={stepIconName(it.stage)!} className="h-6 w-6" /> : null}
                    To make{it.stage ? `: ${it.stage}` : ""}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}

        {orderPdfs.length > 0 && (
          <div className="space-y-2 border-t border-rule pt-4">
            <p className="text-lg font-medium">Order PDF</p>
            {orderPdfs.map((p) => (
              <a
                key={p.id}
                href={`/api/m/${token}/orders/${order.id}/files/${p.id}`}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-12 items-center gap-2 rounded-xl border-2 border-accent bg-accent-soft px-3 text-lg font-medium text-accent-deep"
              >
                <Icon name="note" className="h-5 w-5 shrink-0" />
                <span className="min-w-0 flex-1 break-words">View {p.name}</span>
              </a>
            ))}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 border-t border-rule pt-4">
          {[
            { href: `/m/${token}/orders/${order.id}/print`, icon: "download", text: "PDF", native: false }, // the page with Print, Print tailor slips, Download PDF, Download tailor slips
            { href: `/m/${token}/orders/${order.id}/print?autoprint=1`, icon: "note", text: "Print", native: false }, // opens the print window (Ctrl+P) at once
            { href: `/m/${token}/cart`, icon: "shipments", text: "Cart", native: false },
          ].map((b) => {
            const cls = "flex min-h-12 items-center justify-center gap-2 rounded-xl border border-rule-2 bg-paper-2 px-2 text-lg font-medium text-ink hover:bg-paper-3";
            const inner = (
              <>
                <Icon name={b.icon} className="h-5 w-5" />
                {b.text}
              </>
            );
            return b.native ? (
              <a key={b.text} href={b.href} className={cls}>
                {inner}
              </a>
            ) : (
              <Link key={b.text} href={b.href} className={cls}>
                {inner}
              </Link>
            );
          })}
        </div>
      </section>

      {order.status === "cancelled" && (
        <p role="alert" className="alert alert-error text-xl font-medium">Cancelled - stop work</p>
      )}
      {order.status === "completed" && (
        <p role="status" className="alert alert-success text-xl font-medium">Completed</p>
      )}

      {saved && <p role="status" className="alert alert-success text-lg font-medium">Saved. The office can see it.</p>}
      {noted && <p role="status" className="alert alert-success text-lg font-medium">Note added.</p>}

      {order.status === "active" && !order.confirmedAt && (
        <section className="panel space-y-3 !border-2 !border-accent">
          <h2 className="text-2xl font-medium">Please confirm you have seen this order</h2>
          <p className="text-lg">Press the button to tell the office you have it. Then you can finish steps.</p>
          <form action={confirmOrderAction}>
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="orderId" value={order.id} />
            <button className={`${btnPrimary} w-full gap-2`}>
              <Icon name="eye" className="h-6 w-6" /> I have seen this order
            </button>
          </form>
        </section>
      )}

      {items.map((item) => {
        const ownDesign = itemDesign(item.snapshot.fields, item.values, order.designNumber);
        return (
        <section key={item.id} id={`item-${item.id}`} className="panel scroll-mt-4" style={{ borderColor: item.snapshot.colour }}>
          {/* tap the name to minimize or open the item; the progress bar stays in view when it is closed */}
          <details open={items.length <= 2 || openItem === String(item.id)} className="group">
            <summary className="cursor-pointer list-none space-y-3 [&::-webkit-details-marker]:hidden" title="Tap to minimize or open">
              <div className="flex items-center gap-2">
                <span className="inline-block h-5 w-5 shrink-0 rounded-full" style={{ background: item.snapshot.colour }} />
                <div className="min-w-0 flex-1">
                  <h2 className="flex flex-wrap items-center gap-2 text-2xl font-medium">
                    {item.label}
                    {remakeCount(item.id) > 0 && <span className="rounded-full bg-bad-soft px-3 py-0.5 text-sm font-medium text-bad">Remake</span>}
                  </h2>
                  <p className="text-base text-muted">
                    <bdi translate="no">{order.customerName}</bdi>
                    {ownDesign ? (
                      <span className="rtl:block">
                        <span className="rtl:hidden"> - </span>
                        Design: <bdi translate="no">{ownDesign}</bdi>
                      </span>
                    ) : null}
                  </p>
                </div>
                <Icon name="chevron" className="h-6 w-6 shrink-0 text-muted transition-transform group-open:rotate-180" />
              </div>
              <StageTrack steps={itemTrack(item.id)} />
            </summary>
            <div className="mt-4 space-y-3">
              <MasterItemFields
                token={token}
                orderId={order.id}
                itemId={item.id}
                snapshot={item.snapshot}
                values={withOrderNumber(item.snapshot.fields, item.values, order.officeNumber, order.orderNumber)}
                canEdit={order.status === "active"}
                afterMeasurements={<DesignPictures token={token} itemId={item.id} fieldKeys={designFieldKeys(item.snapshot.fields)} boxKeys={designBoxKeys(item.snapshot.fields)} only="design" />}
              />
              <MasterStages
                token={token}
                orderId={order.id}
                itemId={item.id}
                fields={item.snapshot.fields}
                skipKeys={[...designFieldKeys(item.snapshot.fields), ...designBoxKeys(item.snapshot.fields)]}
                turn={order.canComplete}
                confirmed={!!order.confirmedAt}
              />
              {/* the Reference picture field's pictures go last, after the form and the steps (the design's are under Measurements) */}
              <DesignPictures token={token} itemId={item.id} fieldKeys={designFieldKeys(item.snapshot.fields)} only="reference" />
            </div>
          </details>
          {order.status === "active" && readyItems.has(item.id) && (
            <Link
              href={`/m/${token}/cart`}
              className="mt-3 flex min-h-12 items-center gap-2 rounded-2xl bg-ok-soft px-4 py-2 text-lg font-medium text-ok"
            >
              <Icon name="shipments" className="h-5 w-5 shrink-0" />
              <span className="flex-1">Finished. It is in your cart, ready to send.</span>
              <Icon name="arrow" className="rtl-flip h-4 w-4 shrink-0" />
            </Link>
          )}
        </section>
        );
      })}
      {(order.details || notePics.length > 0) && (
        <div className="panel space-y-3">
          {order.details && <p className="whitespace-pre-wrap text-lg">{order.details}</p>}
          {notePics.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {notePics.map((p) => (
                <a key={p.id} href={`/api/m/${token}/photos/${p.id}`} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-2xl border border-rule bg-paper-3" aria-label="Open the picture full size">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/m/${token}/photos/${p.id}?thumb=1`} alt="Picture with the notes" className="h-full w-full object-cover" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* the video is at the bottom, after the items, steps and notes: the master's work comes first */}
      {orderVideos.length > 0 && (
        <section className="panel space-y-3">
          <h2 className="text-xl font-medium">Video</h2>
          {orderVideos.map((v) => (
            <div key={v.id} className="space-y-1">
              {/* preload="none": nothing is downloaded until the master taps play (weak internet) */}
              <video
                controls
                playsInline
                preload="none"
                className="aspect-video w-full rounded-xl bg-black"
                src={`/api/m/${token}/orders/${order.id}/videos/${v.id}`}
              />
              <p className="break-words text-sm text-muted">
                <bdi translate="no">{v.name}</bdi>
              </p>
            </div>
          ))}
        </section>
      )}

      {e === "note-empty" && <p role="alert" className="alert alert-error text-lg font-medium">Write something in the note first.</p>}
      {e === "not-confirmed" && <p role="alert" className="alert alert-error text-lg font-medium">Press &quot;I have seen this order&quot; first.</p>}
      {e === "undo-no" && <p role="alert" className="alert alert-error text-lg font-medium">This step cannot be undone now. Ask the office.</p>}
      {e && e !== "not-active" && e !== "note-empty" && e !== "not-confirmed" && e !== "undo-no" && (
        <p role="alert" className="alert alert-error text-lg font-medium">
          {e === "needs-photo"
            ? "This step needs an approved photo first."
            : e === "needs-fields"
              ? "Some required fields are empty. Fill them in, then finish the step."
              : "That did not work. Please try again."}
        </p>
      )}
      {e === "not-shipped" && (
        <p role="alert" className="alert alert-error text-lg font-medium">Send the items first. The order closes when all are sent.</p>
      )}

      {order.status === "active" &&
        (items.length > 0 ? (
          // an order with items is closed by sending them, so "Mark complete" would only be a way round shipping
          <p className="alert text-lg">This order closes when every item is sent. Use the Cart.</p>
        ) : order.canComplete ? (
          <form action={completeOrderAction}>
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="orderId" value={order.id} />
            <button className={`${btnPrimary} w-full gap-2`}>
              <Icon name="check" className="h-6 w-6" /> Mark complete
            </button>
          </form>
        ) : (
          <p className="alert text-lg">
            You can finish this order after the orders above it.
          </p>
        ))}

      <section className="panel">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-xl font-medium [&::-webkit-details-marker]:hidden">
            <span className="flex-1">History</span>
            <span className="rounded-full bg-paper-3 px-3 text-base">{history.length}</span>
            <Icon name="chevron" className="h-5 w-5 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-3">
            <HistoryList lines={history} />
          </div>
        </details>
      </section>
    </div>
  );
}
