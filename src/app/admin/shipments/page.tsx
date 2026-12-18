import Link from "next/link";
import { arrivalDays } from "@/lib/arrived";
import { issues } from "@/lib/receiving";
import { markShipmentsSeen, submittedShipmentsForAdmin } from "@/lib/shipping";
import { EmptyState, PageHeader, fmtDate } from "@/components/ui";
import { SearchBox } from "@/components/SearchBox";
import { cleanQuery, matchesQuery } from "@/lib/list-search";
import { DownloadLink } from "@/components/DownloadLink";
import { Icon } from "@/components/Icon";
import { ShipmentFiles } from "@/components/ShipmentFiles";
import { shipmentFilesOf } from "@/lib/shipment-files";

export const dynamic = "force-dynamic";

type Row = ReturnType<typeof submittedShipmentsForAdmin>[number];
/** Where one sent item stands, worst first: the order the tags and the filters use. */
type State = "missing" | "issue" | "tell" | "way" | "told" | "back";
type Line = { itemId: number; label: string; state: State; day: string | null };
type Group = { orderId: number; orderNumber: number; customerName: string; designNumber: string | null; lines: Line[] };

const TAG: Record<State, { words: (day: string | null) => string; tone: string }> = {
  missing: { words: () => "Not in the box", tone: "bg-bad-soft text-bad" },
  issue: { words: () => "Issue raised", tone: "bg-bad-soft text-bad" },
  tell: { words: () => "Arrived, customer not told", tone: "bg-amber-100 text-amber-800" },
  way: { words: () => "On the way", tone: "bg-cool-soft text-cool" },
  told: { words: (d) => `Arrived, customer told${d ? ` ${d}` : ""}`, tone: "bg-ok-soft text-ok" },
  back: { words: () => "Went back to the master", tone: "bg-paper-3 text-muted" },
};
const ORDER: State[] = ["missing", "issue", "tell", "way", "told", "back"];
const FILTERS = { new: "New", way: "On the way", tell: "Customer not told", problem: "With a problem" } as const;
type Filter = keyof typeof FILTERS;

function Tag({ state, day = null }: { state: State; day?: string | null }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${TAG[state].tone}`}>{TAG[state].words(day)}</span>;
}

function Stat({ n, label, icon, tone, href, on }: { n: number; label: string; icon: string; tone: string; href: string; on: boolean }) {
  return (
    <Link href={href} aria-current={on ? "true" : undefined} className={`flex items-center gap-3 rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-sm ${tone} ${on ? "ring-2 ring-accent ring-offset-2 ring-offset-paper" : ""}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/70">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <span>
        <span className="block text-2xl font-semibold leading-none">{n}</span>
        <span className="mt-1 block text-sm leading-tight">{label}</span>
      </span>
    </Link>
  );
}

/** A bill or packed-items photo: big enough to read, press for full size, with its download. */
function Photo({ id, title }: { id: number | null; title: string }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-muted">{title}</p>
      {id ? (
        <div className="space-y-2">
          <a href={`/api/admin/photos/${id}`} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-rule bg-paper-3" title="Open full size">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/admin/photos/${id}`} alt={title} loading="lazy" className="max-h-72 w-full object-contain" />
          </a>
          <DownloadLink href={`/api/admin/photos/${id}`} label="Download" className="!min-h-10" />
        </div>
      ) : (
        <div className="grid h-28 place-items-center rounded-xl border border-dashed border-rule-2 bg-paper text-sm text-muted">The master added none</div>
      )}
    </div>
  );
}

/**
 * The shipments, newest first. A master sends all his finished items in one shipment with one bill, so a card shows
 * the master, the date and the customers in it. Pressing a customer opens, right there, what was sent for them, where
 * each item stands, the bill and the photo of the packed items (no order form, no measurements).
 */
export default async function Shipments({ searchParams }: { searchParams: Promise<{ q?: string; master?: string; show?: string }> }) {
  const { q, master, show } = await searchParams;
  const search = cleanQuery(q); // customer name, order number, master name
  const filter = show && show in FILTERS ? (show as Filter) : null;
  const all = submittedShipmentsForAdmin(); // newest first

  // where every sent item stands
  const days = arrivalDays(all.flatMap((s) => s.items.map((i) => i.itemId)));
  const open = issues(true);
  const missing = new Set(open.filter((x) => x.missing).map((x) => x.itemId));
  const raised = new Set(open.filter((x) => !x.missing).map((x) => x.itemId));
  const stateOf = (i: Row["items"][number]): Line => {
    const d = days.get(i.itemId);
    const state: State = i.returned ? "back" : missing.has(i.itemId) ? "missing" : raised.has(i.itemId) ? "issue" : d?.told ? "told" : d?.arrived ? "tell" : "way";
    return { itemId: i.itemId, label: i.label, state, day: state === "told" ? (d?.told ?? null) : null };
  };
  /** The items of a shipment, grouped by customer (one shipment can hold several customers, with one bill). */
  const byCustomer = (s: Row): Group[] => {
    const groups = new Map<number, Group>();
    for (const i of s.items) {
      const g = groups.get(i.orderId) ?? { orderId: i.orderId, orderNumber: i.orderNumber, customerName: i.customerName, designNumber: i.designNumber, lines: [] };
      g.lines.push(stateOf(i));
      groups.set(i.orderId, g);
    }
    return [...groups.values()];
  };
  const officeFiles = shipmentFilesOf(all.map((s) => s.id)); // what the office added itself
  const cards = all.map((s) => ({ s, groups: byCustomer(s), files: officeFiles.get(s.id) ?? [] }));
  const has = (c: (typeof cards)[number], ...states: State[]) => c.groups.some((g) => g.lines.some((l) => states.includes(l.state)));
  const fits = (c: (typeof cards)[number], f: Filter) => (f === "new" ? c.s.isNew : f === "way" ? has(c, "way") : f === "tell" ? has(c, "tell") : has(c, "missing", "issue"));
  const count = (f: Filter) => cards.filter((c) => fits(c, f)).length;
  const counts = { new: count("new"), way: count("way"), tell: count("tell"), problem: count("problem") }; // before this visit clears "new"

  const masterNames = [...new Set(all.map((s) => s.masterName))].sort((a, b) => a.localeCompare(b));
  const rows = cards.filter(
    (c) =>
      (!master || c.s.masterName === master) &&
      (!filter || fits(c, filter)) &&
      matchesQuery(search, { text: [c.s.masterName, ...c.s.items.map((i) => i.customerName)], orderNumbers: c.s.items.map((i) => i.orderNumber) }),
  );
  // Shown once now; the "new" badge clears after this page has been opened (only for the shipments on screen).
  markShipmentsSeen(rows.filter((r) => r.s.isNew).map((r) => r.s.id));

  const href = (next: { show?: Filter | null; master?: string | null }) => {
    const p = new URLSearchParams();
    const f = next.show === undefined ? filter : next.show;
    const m = next.master === undefined ? master : next.master;
    if (f) p.set("show", f);
    if (m) p.set("master", m);
    if (search) p.set("q", search);
    return `/admin/shipments${p.size ? `?${p}` : ""}`;
  };
  const tile = (f: Filter) => ({ href: href({ show: filter === f ? null : f }), on: filter === f });
  const chip = (label: string, to: string, on: boolean) => (
    <Link key={label} href={to} aria-current={on ? "true" : undefined} className={`inline-flex min-h-10 shrink-0 items-center rounded-xl px-3.5 text-base font-medium transition-colors ${on ? "bg-accent text-white shadow-sm" : "text-ink-2 hover:bg-paper-3"}`}>
      {label}
    </Link>
  );

  return (
    <div className="space-y-5">
      <PageHeader icon="shipments" title="Shipments" sub="What the masters sent. Press a customer to see the items, the bill and the packed photo." />

      {all.length === 0 ? (
        <EmptyState title="No shipments yet">When a master sends items, they appear here with the bill.</EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat n={counts.new} label={counts.new === 1 ? "new shipment" : "new shipments"} icon="shipments" tone="border-accent/30 bg-accent/10 text-accent-deep" {...tile("new")} />
            <Stat n={counts.way} label="with items on the way" icon="box" tone="border-rule bg-paper-2 text-ink-2" {...tile("way")} />
            <Stat n={counts.tell} label="arrived, customer not told" icon="phone" tone={counts.tell ? "border-amber-300 bg-amber-50 text-amber-800" : "border-rule bg-paper-2 text-muted"} {...tile("tell")} />
            <Stat n={counts.problem} label="with a problem" icon="alert" tone={counts.problem ? "border-bad/40 bg-bad-soft text-bad" : "border-rule bg-paper-2 text-muted"} {...tile("problem")} />
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-rule bg-paper-2 p-2 lg:flex-row lg:items-center">
            <nav aria-label="Show shipments by master" className="flex min-w-0 flex-1 flex-wrap gap-1">
              {chip("All masters", href({ master: null }), !master)}
              {masterNames.map((m) => chip(m, href({ master: m }), master === m))}
            </nav>
            <div className="lg:w-80">
              <SearchBox q={search} placeholder="Search name, order or master" />
            </div>
          </div>

          {filter && (
            <p className="flex flex-wrap items-center gap-2 text-base">
              Showing: <span className="font-medium">{FILTERS[filter]}</span>
              <Link href={href({ show: null })} className="link font-medium">
                Show all
              </Link>
            </p>
          )}
        </>
      )}

      {all.length > 0 && rows.length === 0 && <EmptyState title="No shipments match">{search ? "Try another word, or press Clear." : "Nothing here right now. Press Show all."}</EmptyState>}

      <ul className="space-y-4">
        {rows.map(({ s, groups, files }) => (
          <li key={s.id} className={`overflow-hidden rounded-2xl border bg-paper-2 ${s.isNew ? "border-accent/60 shadow-sm" : "border-rule"}`}>
            <div className="flex flex-wrap items-center gap-3 border-b border-rule bg-paper px-4 py-3">
              <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-lg font-semibold uppercase text-white">
                {s.masterName.trim().charAt(0)}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="flex flex-wrap items-center gap-2 text-xl font-semibold leading-tight">
                  <bdi>{s.masterName}</bdi>
                  {s.isNew && <span className="rounded-full bg-accent px-2.5 py-0.5 text-sm font-medium text-white">New</span>}
                </h2>
                <p className="text-sm text-muted">
                  Sent {fmtDate(s.submittedAt)} &middot; {s.items.length} {s.items.length === 1 ? "item" : "items"} &middot; {groups.length} {groups.length === 1 ? "customer" : "customers"}
                </p>
              </div>
              <div className="flex w-full flex-wrap gap-1.5 text-sm font-medium sm:w-auto">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${s.billPhotoId ? "bg-ok-soft text-ok" : "bg-paper-3 text-muted"}`}>
                  <Icon name="receipt" className="h-4 w-4" /> {s.billPhotoId ? "Bill" : "No bill"}
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${s.packagePhotoId ? "bg-ok-soft text-ok" : "bg-paper-3 text-muted"}`}>
                  <Icon name="picture" className="h-4 w-4" /> {s.packagePhotoId ? "Packed photo" : "No packed photo"}
                </span>
              </div>
            </div>

            <ShipmentFiles shipmentId={s.id} files={files.map((f) => ({ id: f.id, name: f.name, kind: f.kind }))} />

            <ul className="divide-y divide-rule">
              {groups.map((g) => {
                const worst = ORDER.find((st) => g.lines.some((l) => l.state === st)) ?? "way";
                const worstDay = g.lines.find((l) => l.state === worst)?.day ?? null;
                const problem = g.lines.some((l) => l.state === "missing" || l.state === "issue");
                return (
                  <li key={g.orderId}>
                    <details className="group/cust" open={groups.length === 1 && s.isNew}>
                      <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-paper/70 [&::-webkit-details-marker]:hidden">
                        <span className="text-lg font-medium">
                          <span className="text-muted">#{g.orderNumber}</span> <bdi>{g.customerName}</bdi>
                        </span>
                        {g.designNumber && <span className="rounded-full bg-paper-3 px-2.5 py-0.5 text-sm">Design {g.designNumber}</span>}
                        <span className="text-sm text-muted">
                          {g.lines.length} {g.lines.length === 1 ? "item" : "items"}
                        </span>
                        <span className="ms-auto flex items-center gap-2">
                          <Tag state={worst} day={worstDay} />
                          <Icon name="chevron" className="h-5 w-5 text-muted transition-transform group-open/cust:rotate-180" />
                        </span>
                      </summary>

                      <div className="grid grid-cols-1 gap-5 border-t border-rule bg-paper/50 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_minmax(0,16rem)]">
                        <div className="min-w-0">
                          <p className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-muted">Sent for this customer</p>
                          <ul className="divide-y divide-rule rounded-xl border border-rule bg-paper-2">
                            {g.lines.map((l) => (
                              <li key={l.itemId} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2.5">
                                <span className="flex min-w-0 items-center gap-2 text-base font-medium">
                                  <Icon name="hanger" className="h-5 w-5 shrink-0" />
                                  <bdi className={`break-words ${l.state === "back" ? "text-muted line-through" : ""}`}>{l.label}</bdi>
                                </span>
                                <Tag state={l.state} day={l.day} />
                              </li>
                            ))}
                          </ul>
                          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                            {problem && (
                              <Link href="/admin/receiving" className="link font-medium text-bad">
                                See the issue
                              </Link>
                            )}
                            <Link href={`/admin/orders/${g.orderId}`} className="link text-muted">
                              Open the customer&apos;s page
                            </Link>
                          </p>
                        </div>
                        <Photo id={s.billPhotoId} title="Bill" />
                        <Photo id={s.packagePhotoId} title="Packed items" />
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
