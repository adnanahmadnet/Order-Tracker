"use client";

import { useRef, useState } from "react";
import { sendShipmentAction } from "@/app/m/actions";
import { Icon } from "./Icon";
import { PhotoUpload } from "./PhotoUpload";

// orderId + order ("#18 Bilal"): the order the item is listed under; sub: the item's design number
type Choice = { id: number; label: string; sub?: string; orderId?: number; order?: string };
export type LockedChoice = Choice & { blockers: string[] };

/** The items one order after the other, in the order they came in. Items without an order share one untitled group. */
function byOrder(items: Choice[]) {
  const groups: { key: number; title: string; items: Choice[] }[] = [];
  for (const i of items) {
    const key = i.orderId ?? 0;
    const g = groups.find((x) => x.key === key);
    if (g) g.items.push(i);
    else groups.push({ key, title: i.order ?? "", items: [i] });
  }
  return groups;
}

/** One order of the cart: its name and item count on a bar that folds and unfolds the items under it. */
function OrderGroup({ title, count, open, onToggle, children }: { title: string; count: number; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  if (!title) return <>{children}</>;
  return (
    <li className="overflow-hidden rounded-xl border border-rule-2 bg-white">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-10 w-full items-center gap-2 bg-paper-3 px-3 py-1 text-start text-base font-medium">
        <bdi translate="no" className="min-w-0 flex-1 break-words">{title}</bdi>
        <bdi translate="no" className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full border border-rule-2 px-1.5 text-sm">{count}</bdi>
        <Icon name="chevron" className={`h-5 w-5 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <ul className="my-1.5 me-1.5 ms-5 space-y-1.5 border-s-2 border-accent/40 ps-2.5">{children}</ul>}
    </li>
  );
}

/** Items that cannot be sent yet, with exactly what is missing for each. */
export function LockedItems({ items }: { items: LockedChoice[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.id} className="panel space-y-1">
          <div className="flex items-center gap-2 text-xl font-medium">
            <Icon name="lock" className="h-5 w-5 shrink-0" />
            {i.label}
          </div>
          <p className="text-base text-muted">Not ready to send yet:</p>
          <ul className="list-disc space-y-0.5 ps-5 text-base">
            {i.blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** A step heading: the number in grey, the title, and a short line under it. */
function StepTitle({ n, children, note, hint }: { n: number; children: React.ReactNode; note?: string; hint?: string }) {
  return (
    <div className="space-y-1">
      <h2 className="flex items-center gap-2 text-xl font-medium">
        <span className="text-muted">{n}.</span>
        <span className="flex-1">{children}</span>
        {note && <span className="rounded-full border border-rule-2 px-2.5 py-0.5 text-xs font-medium uppercase tracking-wide text-muted">{note}</span>}
      </h2>
      {hint && <p className="text-base text-muted">{hint}</p>}
    </div>
  );
}

/** A small tag on the right of a checklist row. */
function Tag({ children, on }: { children: React.ReactNode; on?: boolean }) {
  return <span className={`ml-auto shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${on ? "bg-ok-soft text-ok" : "border border-rule-2 text-muted"}`}>{children}</span>;
}

// The "please confirm" pop-up opens this long after the too-fast tick, so it does not jump at the karigar mid-tap.
const POPUP_DELAY_MS = 400;

/**
 * The whole shipment on one page: choose the items, add the bill photo, send.
 * The ticks live in this component, so adding a photo (which refreshes the page) never loses them.
 */
export function ShipmentFlow({
  token,
  orderId,
  shipmentId,
  turnOk,
  ready,
  locked,
  initialPicked,
  billPhotoId,
  packagePhotoId,
  error,
  tickSeconds = 2,
  needBill = false,
  needPack = false,
}: {
  token: string;
  orderId: number;
  shipmentId: number | null; // null until a photo is added or Send is pressed
  turnOk: boolean;
  ready: Choice[];
  locked?: LockedChoice[];
  initialPicked: number[];
  billPhotoId: number | null;
  packagePhotoId: number | null;
  error: string | null;
  tickSeconds?: number; // the least time between a tick and the first tick on another customer's order, set by the office (0 = never ask)
  needBill?: boolean; // the office made the bill photo a must
  needPack?: boolean; // the office made the packed-items photo a must
}) {
  const [picked, setPicked] = useState<number[]>(initialPicked);
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  // orders the karigar folded up ("in:<order>" in Your shipment, "out:<order>" in Pending shipment); all start open
  const [folded, setFolded] = useState<string[]>([]);
  const fold = (key: string) => setFolded((f) => (f.includes(key) ? f.filter((x) => x !== key) : [...f, key]));

  // the second screen: he ticks the items that are really there, before Send works. Inside one customer's order he
  // can tick as fast as he likes. A tick on ANOTHER customer's order that comes sooner after the last tick than the
  // office allows is not taken: a pop-up (after a short pause) asks him to confirm that item by name.
  const [confirming, setConfirming] = useState(false);
  const [ticked, setTicked] = useState<number[]>([]);
  const [asking, setAsking] = useState<Choice | null>(null);
  const lastTick = useRef(0); // when the last tick was taken, on the clock of the tap events (event.timeStamp)
  const lastOrder = useRef<number | undefined>(undefined); // the order of the last tick taken
  const ask = useRef<HTMLDialogElement>(null);
  const popup = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stopAsking = () => {
    clearTimeout(popup.current);
    setAsking(null);
  };
  const startConfirm = () => {
    setTicked([]);
    lastTick.current = 0; // the first box can be ticked at once
    setConfirming(true);
    window.scrollTo(0, 0);
  };
  const accept = (i: Choice, at: number) => {
    setTicked((t) => (t.includes(i.id) ? t : [...t, i.id]));
    lastTick.current = at;
    lastOrder.current = i.orderId;
  };
  const tick = (i: Choice, at: number) => {
    if (ticked.includes(i.id)) return setTicked((t) => t.filter((x) => x !== i.id)); // taking a tick off is always allowed
    if (asking) return; // the pop-up for another item is on its way
    if (lastTick.current && i.orderId !== lastOrder.current && at - lastTick.current < tickSeconds * 1000) {
      setAsking(i);
      popup.current = setTimeout(() => ask.current?.showModal(), POPUP_DELAY_MS);
      return;
    }
    accept(i, at);
  };

  const hasItems = picked.length > 0;
  const pending = ready.filter((i) => !picked.includes(i.id)); // finished items the karigar left out of the shipment
  // a photo is optional unless the office made it a must on Settings
  const photosOk = (!needBill || billPhotoId !== null) && (!needPack || packagePhotoId !== null);
  const canSend = hasItems && turnOk && photosOk;
  const photoUrl = (id: number) => `/api/m/${token}/photos/${id}`;
  const endpoint = `/api/m/${token}/orders/${orderId}/ship-photos`;
  const mark = (ok: boolean) => <Icon name={ok ? "check" : "alert"} className={`h-5 w-5 shrink-0 ${ok ? "text-leaf" : "text-muted"}`} />;

  if (confirming) {
    const sending = ready.filter((i) => picked.includes(i.id));
    const allTicked = sending.every((i) => ticked.includes(i.id));
    // only what he ticked is sent; an item he did not tick stays in the cart for another day
    const going = sending.filter((i) => ticked.includes(i.id));
    return (
      <form action={sendShipmentAction} className="mx-auto w-full max-w-xl space-y-4">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="orderId" value={orderId} />
        <input type="hidden" name="shipmentId" value={shipmentId ?? ""} />
        {going.map((i) => (
          <input key={i.id} type="hidden" name="inc" value={i.id} />
        ))}
        {error && (
          <p role="alert" className="rounded-2xl bg-thread/10 p-4 text-lg font-medium text-thread">
            {error}
          </p>
        )}
        <div className="space-y-1">
          <h2 className="text-2xl font-medium">Is every item here?</h2>
          <p className="text-lg text-muted">Look at each item, then tick it.</p>
          <p className="text-lg text-muted">Only ticked items are sent. The others stay in the cart.</p>
        </div>
        <p role="status" className={`flex min-h-12 items-center justify-end gap-2 rounded-xl border px-3 text-lg font-medium ${allTicked ? "border-ok/30 bg-ok-soft/40" : "border-rule-2 bg-paper-3"}`}>
          {allTicked && <Icon name="check" className="h-5 w-5 shrink-0" />}
          <bdi translate="no" className="shrink-0 text-base">
            {ticked.length} / {sending.length}
          </bdi>
        </p>
        <ul className="space-y-2">
          {byOrder(sending).map((g) => (
            <li key={g.key} className="overflow-hidden rounded-xl border border-rule-2 bg-white">
              {g.title && (
                <bdi translate="no" className="flex min-h-10 items-center bg-paper-3 px-3 py-1 text-base font-medium">
                  {g.title}
                </bdi>
              )}
              <ul className="my-1.5 me-1.5 ms-5 space-y-1.5 border-s-2 border-accent/40 ps-2.5">
                {g.items.map((i) => {
                  const on = ticked.includes(i.id);
                  return (
                    <li key={i.id}>
                      <label className={`flex min-h-11 items-center gap-3 rounded-lg border-2 px-3 py-1 text-base leading-tight ${on ? "border-ok/40 bg-ok-soft" : "border-rule-2 bg-white"}`}>
                        <span className="min-w-0 flex-1 break-words font-medium">
                          {i.label}
                          {i.sub && <span className="block text-xs font-normal text-muted" translate="no">{i.sub}</span>}
                        </span>
                        <input type="checkbox" name="chk" value={i.id} checked={on} onChange={(e) => tick(i, e.timeStamp)} className="checkbox h-7 w-7 shrink-0" />
                      </label>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
        <button
          disabled={going.length === 0}
          className="btn h-auto min-h-14 w-full gap-2 rounded-xl border !border-ink !bg-ink px-5 py-3 text-lg !text-white disabled:!border-rule-2 disabled:!bg-paper-3 disabled:!text-muted"
        >
          Send to shipping <Icon name="arrow" className="rtl-flip h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => {
            stopAsking();
            setConfirming(false);
          }}
          className="btn btn-ghost min-h-12 w-full gap-2 text-lg"
        >
          <Icon name="arrow" className="h-4 w-4 rotate-180 rtl:rotate-0" /> Back
        </button>
        <dialog ref={ask} onClose={() => setAsking(null)} className="m-auto w-[min(92vw,24rem)] rounded-2xl border border-rule-2 bg-white p-5 text-ink shadow-xl backdrop:bg-black/50">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Icon name="alert" className="h-9 w-9 shrink-0" />
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-medium leading-snug">Please confirm this item is there.</h2>
                <p className="break-words text-xl font-medium">{asking?.label}</p>
                {asking?.order && <bdi translate="no" className="block break-words text-base text-muted">{asking.order}{asking.sub ? ` - ${asking.sub}` : ""}</bdi>}
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                if (asking) accept(asking, e.timeStamp);
                ask.current?.close();
              }}
              className="btn h-auto min-h-14 w-full rounded-xl border !border-ink !bg-ink px-5 py-3 text-lg !text-white"
            >
              Yes, it is here
            </button>
            <button type="button" onClick={() => ask.current?.close()} className="link mx-auto flex min-h-12 items-center text-base font-medium">
              Not now
            </button>
          </div>
        </dialog>
      </form>
    );
  }

  return (
    <div className="space-y-6 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:space-y-0">
      <div className="space-y-8 lg:order-2">
        {!turnOk && (
          <p role="status" className="rounded-2xl bg-paper-3 p-4 text-lg font-medium">
            You can send this order after the orders above it. You can still get the bill photo ready now.
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-2xl bg-thread/10 p-4 text-lg font-medium text-thread">
            {error}
          </p>
        )}

        {/* only items that are NOT in "Your shipment" are listed here: they appear when the karigar takes one out with the cross, and go back when he ticks it */}
        {(pending.length > 0 || (locked?.length ?? 0) > 0) && (
        <section className="space-y-3">
          <StepTitle n={1} hint="Items you took out of the shipment. Tap the tick to put one back.">
            Pending shipment
          </StepTitle>
          <ul className="space-y-2">
            {byOrder(pending).map((g) => (
            <OrderGroup key={g.key} title={g.title} count={g.items.length} open={!folded.includes(`out:${g.key}`)} onToggle={() => fold(`out:${g.key}`)}>
            {g.items.map((i) => {
              const on = picked.includes(i.id);
              return (
                <li key={i.id} className="flex items-center gap-3 rounded-xl border-2 border-bad/40 bg-bad-soft/40 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="break-words text-base font-medium">{i.label}</span>
                      <span className="rounded-full bg-ok-soft px-2.5 py-0.5 text-xs font-medium text-ok">Ready</span>
                    </span>
                    {i.sub && <span className="block text-xs text-muted" translate="no">{i.sub}</span>}
                    <span className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                      <Icon name="check" className="h-4 w-4 text-ok" /> I checked it is here
                    </span>
                  </span>
                  {/* an item that is in the shipment has no button here (the red cross is in "Your shipment"); an item that is out has a green tick to put it back */}
                  {!on && (
                    <button
                      type="button"
                      onClick={() => toggle(i.id)}
                      aria-label={`Put ${i.label} in the shipment`}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-ok bg-ok text-white"
                    >
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m5 12.5 4.5 4.5L19 7.5" />
                      </svg>
                    </button>
                  )}
                </li>
              );
            })}
            </OrderGroup>
            ))}
          </ul>
          <LockedItems items={locked ?? []} />
        </section>
        )}
      </div>

      {/* on a phone the panel runs from one edge of the screen to the other (-mx-4 takes back the page's own padding) */}
      <div className="-mx-4 space-y-4 overflow-hidden border-y border-rule-2 bg-paper-2 px-2 py-5 shadow-sm sm:mx-0 sm:rounded-3xl sm:border sm:px-5 lg:sticky lg:top-4 lg:order-1">
        <span aria-hidden className="-mx-2 -mt-5 mb-1 block h-1 sm:-mx-5bg-gradient-to-r from-accent via-accent-deep to-ink" />
        <h2 className="flex items-center gap-2 px-2 text-xl font-medium sm:px-0">
          <Icon name="shipments" className="h-6 w-6" />
          <span className="flex-1">Your shipment</span>
          <span className="grid h-7 min-w-7 place-items-center rounded-full border border-rule-2 px-2 text-base">{picked.length}</span>
        </h2>

        {picked.length > 0 && (
          <ul className="space-y-2">
            {byOrder(ready.filter((i) => picked.includes(i.id))).map((g) => (
              <OrderGroup key={g.key} title={g.title} count={g.items.length} open={!folded.includes(`in:${g.key}`)} onToggle={() => fold(`in:${g.key}`)}>
              {g.items.map((i) => (
                <li key={i.id} className="flex items-center gap-2 rounded-lg border border-rule-2 bg-white py-1 pe-1.5 ps-3 text-base leading-tight">
                  <span className="min-w-0 flex-1 break-words font-medium">
                    {i.label}
                    {i.sub && <span className="block text-xs font-normal text-muted" translate="no">{i.sub}</span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggle(i.id)}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-bad bg-white text-bad"
                    aria-label={`Take ${i.label} out of the shipment`}
                  >
                    <Icon name="close" className="h-4 w-4" />
                  </button>
                </li>
              ))}
              </OrderGroup>
            ))}
          </ul>
        )}

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Before you send</p>
          <ul className="space-y-2 text-base">
            <li className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 ${hasItems ? "border-ok/30 bg-ok-soft/40" : "border-rule-2"}`}>
              {mark(hasItems)} <span className={hasItems ? "" : "text-muted"}>{hasItems ? `${picked.length} item${picked.length === 1 ? "" : "s"} chosen` : "Choose the items"}</span>
              {hasItems && <Tag on>Done</Tag>}
            </li>
            {/* the two photos are optional: a plus on the row adds one (the camera opens); a small picture shows it is there */}
            {[
              { id: billPhotoId, need: needBill, kind: "bill", name: "Bill photo", added: "Bill photo added", alt: "Bill", again: "Take the bill photo again", add: "Take photo of bill" },
              { id: packagePhotoId, need: needPack, kind: "package", name: "Packed items photo", added: "Packed items photo", alt: "Packed items", again: "Take the photo again", add: "Take photo of packed items" },
            ].map((r) => (
              <li key={r.kind} className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 ${r.id !== null ? "border-ok/30 bg-ok-soft/40" : r.need ? "border-bad/40 bg-bad-soft/40" : "border-rule-2"}`}>
                {r.id !== null ? (
                  <a href={photoUrl(r.id)} target="_blank" rel="noreferrer" className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`${photoUrl(r.id)}?thumb=1`} alt={r.alt} className="h-11 w-11 rounded-lg border object-cover" />
                  </a>
                ) : (
                  <Icon name="photos" className="h-5 w-5 shrink-0" />
                )}
                <span className={`min-w-0 flex-1 ${r.id !== null || r.need ? "" : "text-muted"}`}>{r.id !== null ? r.added : r.name}</span>
                {r.id !== null ? <Tag on>Attached</Tag> : r.need ? <span className="ml-auto shrink-0 rounded-full bg-bad px-2.5 py-0.5 text-xs font-medium text-white">Needed</span> : <Tag>Optional</Tag>}
                <PhotoUpload endpoint={endpoint} fields={{ kind: r.kind }} label={r.id !== null ? r.again : r.add} camera iconOnly />
              </li>
            ))}
            {!turnOk && (
              <li className="flex items-center gap-2 rounded-xl border border-rule-2 px-3 py-2.5">
                {mark(false)} Wait for the orders above this one
              </li>
            )}
          </ul>
        </div>

        <button
          type="button"
          onClick={startConfirm}
          disabled={!canSend}
          className="btn h-auto min-h-14 w-full gap-2 rounded-xl border !border-ink !bg-ink px-5 py-3 text-lg !text-white disabled:!border-rule-2 disabled:!bg-paper-3 disabled:!text-muted"
        >
          Continue <Icon name="arrow" className="rtl-flip h-5 w-5" />
        </button>
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <Icon name="info" className="h-4 w-4 shrink-0" /> The office can see it as soon as you send.
        </p>
      </div>
    </div>
  );
}
