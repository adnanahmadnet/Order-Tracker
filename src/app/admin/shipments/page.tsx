import Link from "next/link";
import { toldState } from "@/lib/arrived";
import { markShipmentsSeen, submittedShipmentsForAdmin } from "@/lib/shipping";
import { EmptyState, btnSecondary, fmtDate, input, PageTitle } from "@/components/ui";
import { SearchBox } from "@/components/SearchBox";
import { cleanQuery, matchesQuery } from "@/lib/list-search";
import { DownloadLink } from "@/components/DownloadLink";

export const dynamic = "force-dynamic";

type Row = ReturnType<typeof submittedShipmentsForAdmin>[number];

/** The items of a shipment, grouped by customer (one shipment can hold several customers, with one bill). */
function byCustomer(s: Row) {
  const groups = new Map<number, { orderId: number; orderNumber: number; customerName: string; designNumber: string | null; labels: string[]; itemIds: number[] }>();
  for (const i of s.items) {
    const g = groups.get(i.orderId) ?? { orderId: i.orderId, orderNumber: i.orderNumber, customerName: i.customerName, designNumber: i.designNumber, labels: [], itemIds: [] };
    g.labels.push(i.label);
    if (!i.returned) g.itemIds.push(i.itemId); // one that went back is not here any more
    groups.set(i.orderId, g);
  }
  return [...groups.values()];
}

/** Where a customer's items of a shipment stand: told, or arrived and still to tell (from the customer page's Items arrived box). */
function ToldTag({ itemIds }: { itemIds: number[] }) {
  const s = toldState(itemIds);
  if (!s) return null;
  return s === "waiting" ? (
    <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-sm font-medium text-amber-800">Arrived, customer not told</span>
  ) : (
    <span className="rounded-lg bg-ok-soft px-2 py-0.5 text-sm font-medium text-ok">Customer told {s}</span>
  );
}

/**
 * The shipments, newest first. A master sends all his finished items in one shipment with one bill, so a card shows
 * the master, the date, the items grouped by customer, the bill and the photo of the packed items.
 */
export default async function Shipments({ searchParams }: { searchParams: Promise<{ q?: string; master?: string }> }) {
  const { q, master } = await searchParams;
  const search = cleanQuery(q); // customer name, order number, master name
  const all = submittedShipmentsForAdmin(); // newest first
  const masterNames = [...new Set(all.map((s) => s.masterName))].sort((a, b) => a.localeCompare(b));
  const rows = all.filter(
    (s) =>
      (!master || s.masterName === master) &&
      matchesQuery(search, { text: [s.masterName, ...s.items.map((i) => i.customerName)], orderNumbers: s.items.map((i) => i.orderNumber) }),
  );
  // Shown once now; the "new" badge clears after this page has been opened (only for the shipments on screen).
  markShipmentsSeen(rows.filter((r) => r.isNew).map((r) => r.id));

  return (
    <div className="space-y-4">
      <PageTitle icon="shipments">Shipments</PageTitle>
      {all.length > 0 && (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          <SearchBox q={search} placeholder="Search name, order or master" />
          <form className="flex w-full flex-wrap gap-2">
            {search && <input type="hidden" name="q" value={search} />}
            <select name="master" defaultValue={master ?? ""} aria-label="Master" className={`${input} min-w-0 flex-1 basis-40`}>
              <option value="">All masters</option>
              {masterNames.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <button className={btnSecondary}>Filter</button>
          </form>
        </div>
      )}
      {all.length === 0 && <EmptyState title="No shipments yet">When a master sends items, they appear here with the bill.</EmptyState>}
      {all.length > 0 && rows.length === 0 && <EmptyState title="No shipments match">Try another word, or press Clear.</EmptyState>}
      <ul className="space-y-4">
        {rows.map((s) => {
          const groups = byCustomer(s);
          return (
            <li key={s.id} className={`panel space-y-4 ${s.isNew ? "!bg-accent-soft/50" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-medium">
                  {s.masterName}
                  <span className="ml-2 text-base font-normal text-muted">{fmtDate(s.submittedAt)}</span>
                </h2>
                <div className="flex items-center gap-2">
                  {s.isNew && <span className="rounded-full bg-bad-soft px-3 py-1 text-sm font-medium text-bad">New</span>}
                  <span className="rounded-full bg-paper-3 px-3 py-1 text-base">
                    {s.items.length} item{s.items.length === 1 ? "" : "s"}, {groups.length} customer{groups.length === 1 ? "" : "s"}
                  </span>
                </div>
              </div>

              <ul className="divide-y divide-rule rounded-2xl border border-rule">
                {groups.map((g) => (
                  <li key={g.orderId} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                    <Link href={`/admin/orders/${g.orderId}`} className="link text-lg font-medium">
                      #{g.orderNumber} {g.customerName}
                    </Link>
                    {g.designNumber && <span className="text-base text-muted">Design: {g.designNumber}</span>}
                    <ToldTag itemIds={g.itemIds} />
                    <span className="ml-auto flex flex-wrap gap-2">
                      {g.labels.map((l) => (
                        <span key={l} className="rounded-full border border-rule-2 bg-paper-3/60 px-3 py-0.5 text-base">
                          {l}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-3">
                {s.billPhotoId && (
                  <div className="space-y-1 text-center text-base">
                    <a href={`/api/admin/photos/${s.billPhotoId}`} target="_blank" rel="noreferrer" className="block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/admin/photos/${s.billPhotoId}?thumb=1`} alt="Bill" className="h-28 rounded-xl border" />
                      Bill
                    </a>
                    <DownloadLink href={`/api/admin/photos/${s.billPhotoId}`} label="Download bill" />
                  </div>
                )}
                {s.packagePhotoId && (
                  <div className="space-y-1 text-center text-base">
                    <a href={`/api/admin/photos/${s.packagePhotoId}`} target="_blank" rel="noreferrer" className="block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/admin/photos/${s.packagePhotoId}?thumb=1`} alt="Packed items" className="h-28 rounded-xl border" />
                      Packed items
                    </a>
                    <DownloadLink href={`/api/admin/photos/${s.packagePhotoId}`} label="Download photo" />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
