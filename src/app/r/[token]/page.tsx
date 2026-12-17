import Link from "next/link";
import { receiverPinAction } from "@/app/r/actions";
import { Icon } from "@/components/Icon";
import { ReceiveForm } from "@/components/ReceiveForm";
import { TitleIcon, btnPrimary, input } from "@/components/ui";
import { orderNo } from "@/lib/order-no";
import { requireReceiver, receiverLinkState } from "@/lib/receiver-session";
import { receivingOrders, receivingSummary, type ReceivingItem } from "@/lib/receiving";

const NOTES: Record<string, { text: string; tone: "ok" | "bad" | "plain" }> = {
  received: { text: "Marked as received.", tone: "ok" },
  saved: { text: "Saved.", tone: "ok" },
  reported: { text: "Issues sent to the office. The item is not received yet.", tone: "bad" },
  untick: { text: "Taken back. It is not received yet.", tone: "plain" },
  told: { text: "The customer was already told. Ask the office to take it back.", tone: "bad" },
  "not-sent": { text: "This item was not sent, so it cannot be received.", tone: "bad" },
  missing: { text: "Reported: not in the box. The office will see it.", tone: "bad" },
  unmissing: { text: "Report taken back.", tone: "plain" },
};

/** The state of a sent item, in words and colour. */
function Tag({ item }: { item: ReceivingItem }) {
  if (item.state === "received") return <span className="rounded-full bg-ok/15 px-2.5 py-0.5 text-sm font-medium text-ok">Received</span>;
  if (item.state === "missing") return <span className="rounded-full bg-bad px-2.5 py-0.5 text-sm font-medium text-white">Not in the box</span>;
  return <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-sm font-medium text-accent">Waiting for you</span>;
}

function Stat({ n, label, tone }: { n: number; label: string; tone: string }) {
  return (
    <div className={`rounded-2xl border px-3 py-2.5 ${tone}`}>
      <p className="text-2xl font-semibold leading-none">{n}</p>
      <p className="mt-1 text-sm leading-tight">{label}</p>
    </div>
  );
}

export default async function ReceiverHome({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ e?: string; tab?: string; q?: string; open?: string; note?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  const state = await receiverLinkState(token);
  if (state === "invalid") return <p className="text-xl">This link is not valid. Ask the office for a new link.</p>;
  if (state === "need-pin") {
    return (
      <form action={receiverPinAction} className="mx-auto max-w-sm space-y-4 pt-10">
        <div className="flex items-center gap-3">
          <TitleIcon name="box" large />
          <h1 className="page-title">Receiving</h1>
        </div>
        <p className="text-lg">Enter your code</p>
        <input type="hidden" name="token" value={token} />
        <input name="pin" required autoFocus autoComplete="off" autoCapitalize="characters" className={`${input} min-h-14 text-center text-3xl tracking-widest`} aria-label="Your code" />
        {sp.e === "wrong" && <p className="text-lg font-medium text-bad">Wrong code. Try again.</p>}
        {sp.e === "locked" && <p className="text-lg font-medium text-bad">Too many tries. Wait 5 minutes.</p>}
        <button className={`${btnPrimary} min-h-12 w-full`}>Open</button>
      </form>
    );
  }

  const me = (await requireReceiver(token))!;
  const tab = sp.tab === "done" ? "done" : "waiting";
  const q = (sp.q ?? "").trim();
  const open = Number(sp.open) || 0;
  const list = receivingOrders(tab, q);
  const sum = receivingSummary();
  const note = sp.note ? NOTES[sp.note] : undefined;
  const tabLink = (t: string, label: string, n?: number) => (
    <Link
      href={`/r/${token}?tab=${t}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
      aria-current={tab === t ? "page" : undefined}
      className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full text-base font-medium ${tab === t ? "bg-side text-white" : "text-ink-2 hover:bg-paper-3"}`}
    >
      {label}
      {n ? <span className={`rounded-full px-2 text-sm ${tab === t ? "bg-white text-side" : "bg-accent text-white"}`}>{n}</span> : null}
    </Link>
  );

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <TitleIcon name="box" large />
        <div className="min-w-0">
          <h1 className="page-title text-3xl">Receiving</h1>
          <p className="text-base text-muted">Hello <bdi>{me.name}</bdi>. Open each item, check it, press Received.</p>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2">
        <Stat n={sum.itemsWaiting} label={sum.itemsWaiting === 1 ? "item waiting" : "items waiting"} tone="border-accent/30 bg-accent/10 text-accent-deep" />
        <Stat n={sum.receivedToday} label="received today" tone="border-ok/30 bg-ok-soft text-ok" />
        <Stat n={sum.openIssues} label="with a problem" tone={sum.openIssues ? "border-bad/40 bg-bad-soft text-bad" : "border-rule bg-paper-2 text-muted"} />
      </div>

      <nav className="flex gap-1 rounded-full border border-rule-2 bg-paper-2 p-1" aria-label="Lists">
        {tabLink("waiting", "To receive", sum.customersWaiting)}
        {tabLink("done", "Received")}
      </nav>

      <form className="flex gap-2" action={`/r/${token}`}>
        <input type="hidden" name="tab" value={tab} />
        <input name="q" defaultValue={q} placeholder="Customer name or order number" className={`${input} min-h-12 flex-1`} aria-label="Find a customer" />
        <button className={`${btnPrimary} min-h-12`}>Find</button>
      </form>

      {note && (
        <p className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 text-base font-medium ${note.tone === "ok" ? "bg-ok-soft text-ok" : note.tone === "bad" ? "bg-bad-soft text-bad" : "bg-paper-3"}`}>
          <Icon name={note.tone === "bad" ? "alert" : "check"} className="h-5 w-5" /> {note.text}
        </p>
      )}

      {list.length === 0 && (
        <div className="panel flex flex-col items-center gap-2 py-10 text-center">
          <Icon name={tab === "waiting" ? "check" : "box"} className="h-10 w-10" />
          <p className="text-lg font-medium">{q ? "No customer found." : tab === "waiting" ? "Nothing is waiting. All sent items are received." : "Nothing received yet."}</p>
        </div>
      )}

      {list.map((o) => {
        const sent = o.items.filter((i) => i.state === "waiting" || i.state === "missing" || i.state === "received");
        const later = o.items.filter((i) => i.state === "making" || i.state === "ready");
        const got = sent.filter((i) => i.state === "received").length;
        return (
          <section key={o.id} className="panel space-y-3 !p-4">
            <div>
              <h2 className="flex flex-wrap items-baseline justify-between gap-x-3 text-xl font-semibold">
                <bdi>{o.customer}</bdi>
                <span className="text-base font-normal text-muted">{orderNo(o.number, o.createdAt)}</span>
              </h2>
              <div className="mt-2 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper-3" aria-hidden>
                  <div className="h-full rounded-full bg-ok" style={{ width: `${sent.length ? (got / sent.length) * 100 : 0}%` }} />
                </div>
                <span className="shrink-0 text-sm text-muted">{got} of {sent.length} sent received</span>
              </div>
            </div>

            <ul className="space-y-2">
              {sent.map((i) => (
                <li key={i.id} id={`item-${i.id}`}>
                  <details open={open === i.id} className={`group/it overflow-hidden rounded-2xl border bg-paper-2 ${i.state === "received" ? "border-ok/40" : i.state === "missing" ? "border-bad/50" : "border-accent/40"}`}>
                    <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-3 py-2">
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${i.state === "received" ? "bg-ok text-white" : i.state === "missing" ? "bg-bad-soft text-bad" : "bg-accent/15 text-accent"}`}>
                        <Icon name={i.state === "received" ? "check" : i.state === "missing" ? "alert" : "box"} className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-lg font-semibold leading-tight"><bdi>{i.label}</bdi></span>
                        <span className="text-sm text-muted">{i.checks.length ? `${i.checks.length} to check` : "Nothing to measure"}</span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <Tag item={i} />
                        {i.issues > (i.missing && !i.missing.resolved ? 1 : 0) && <span className="rounded-full bg-bad px-2.5 py-0.5 text-sm font-medium text-white">Problem</span>}
                      </span>
                      <Icon name="chevron" className="h-4 w-4 shrink-0 transition-transform group-open/it:rotate-180" />
                    </summary>
                    <div className="border-t border-rule px-3 py-3">
                      <ReceiveForm token={token} tab={tab} q={q} item={i} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>

            {later.length > 0 && (
              <div className="rounded-2xl bg-paper-3/50 px-3 py-2">
                <p className="text-sm font-semibold text-muted">Not here yet</p>
                <ul className="divide-y divide-rule">
                  {later.map((i) => (
                    <li key={i.id} className="flex min-h-10 items-center justify-between gap-3 py-1.5 text-base">
                      <bdi className="text-ink-2">{i.label}</bdi>
                      <span className="text-sm text-muted">{i.state === "ready" ? "Finished, not sent yet" : `In production${i.stage ? `: ${i.stage}` : ""}`}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
