"use client";

import { useState, useTransition } from "react";
import { setArrivedAction, setToldAction } from "@/app/admin/orders/arrived-actions";
import type { Arrival } from "@/lib/arrived";
import { arrivedMessage } from "@/lib/arrived-message";
import { Icon } from "./Icon";
import { btn } from "./ui";
import { WhatsAppIcon } from "./WhatsAppIcon";

/**
 * On the office's customer page once something was sent: the office ticks the items it has received and checked (saved at
 * once), the message to the customer is made from them, and the button opens WhatsApp with it (the office presses send
 * there) and remembers that the customer was told. The message names the arrived items the customer was not told about
 * yet; when they were told about all of them, all of them. `waBase` is the WhatsApp address up to the text.
 */
export function ArrivedBox({
  orderId,
  customerName,
  arrivals,
  waBase,
  phone,
  mayContact,
}: {
  orderId: number;
  customerName: string;
  arrivals: Arrival[];
  waBase: string;
  phone: string;
  mayContact: boolean | null; // null = the customer never used the tablet, so nobody asked
}) {
  const [items, setItems] = useState(arrivals);
  const [busy, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const run = (change: () => Promise<Arrival[]>, then?: () => void) =>
    start(async () => {
      try {
        setItems(await change());
        setFailed(false);
        then?.();
      } catch {
        setFailed(true);
      }
    });

  const here = items.filter((i) => i.arrivedAt);
  const fresh = here.filter((i) => !i.toldAt);
  const about = fresh.length > 0 ? fresh : here;
  const again = here.length > 0 && fresh.length === 0;
  const text = arrivedMessage(customerName, about.map((i) => i.kind));

  return (
    <section className="panel space-y-4" aria-label="Items arrived">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-medium">
          <Icon name="box" className="h-5 w-5 shrink-0" /> Items arrived
        </h2>
        <p className="text-sm text-muted">Tick each item you received and checked, then tell the customer.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((i) => (
          <label key={i.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-rule-2 px-4 py-2 text-base has-checked:border-ok has-checked:bg-ok-soft">
            <input type="checkbox" className="checkbox checkbox-success" checked={!!i.arrivedAt} disabled={busy} onChange={(e) => { const on = e.target.checked; run(() => setArrivedAction(orderId, i.id, on)); }} />
            <span>
              {i.label}
              {i.arrivedAt && (
                <span className="block text-sm text-muted">
                  Arrived {i.arrivedAt}
                  {i.toldAt ? `, customer told ${i.toldAt}` : ""}
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
      {here.length > 0 && <p className="rounded-2xl bg-paper-3 px-4 py-3 text-base break-words">{text}</p>}
      {mayContact === false && <p className="text-base font-medium text-bad">This customer did not agree to be contacted.</p>}
      {failed && (
        <p role="alert" className="text-base font-medium text-bad">
          That was not saved. Please try again.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          disabled={busy || here.length === 0}
          onClick={() => run(() => setToldAction(orderId, about.map((i) => i.id), true), () => window.location.assign(waBase + encodeURIComponent(text)))}
          className={`${btn} gap-2 !bg-ok-soft !text-ok hover:!brightness-95 disabled:cursor-not-allowed disabled:opacity-50`}
        >
          <WhatsAppIcon className="h-5 w-5 shrink-0" /> {again ? "Send WhatsApp again" : "Send WhatsApp to customer"}
        </button>
        {again && (
          <button type="button" disabled={busy} onClick={() => run(() => setToldAction(orderId, here.map((i) => i.id), false))} className="link min-h-11 text-base">
            I did not send it
          </button>
        )}
        <span className="text-sm text-muted">{phone || "No phone number saved. You can pick the chat yourself."}</span>
      </div>
    </section>
  );
}
