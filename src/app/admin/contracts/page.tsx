import Link from "next/link";
import { setReviewOrderAction } from "@/app/admin/contract/actions";
import { ReviewPanel } from "@/components/ReviewPanel";
import { SearchBox } from "@/components/SearchBox";
import { EmptyState, Notice, PageHeader, btnPrimary, btnSecondary, card, fmtDate } from "@/components/ui";
import { cleanQuery, matchesQuery } from "@/lib/list-search";
import { orderNo } from "@/lib/order-no";
import { contractRecords, type ContractRecord } from "@/lib/review";

const TABS = [
  ["", "All"],
  ["waiting", "Waiting"],
  ["approved", "Approved"],
  ["changed", "Changed"],
] as const;
const inTab = (r: ContractRecord, tab: string) => tab === "" || (tab === "waiting" && r.status === "none") || (tab === "approved" && r.status === "signed") || (tab === "changed" && r.status === "changed");

const NOTES: Record<string, { tone: "success" | "error"; text: string }> = {
  shown: { tone: "success", text: "It is on the review page now." },
  latest: { tone: "success", text: "The review page follows the latest draft again." },
  refused: { tone: "error", text: "A cancelled or archived customer cannot be shown." },
  link: { tone: "success", text: "New link made. Open it on the tablet; the old one no longer works." },
};

/** The record of contracts: who signed (and what), who is still waiting, and what the review page shows. */
export default async function ContractsPage({ searchParams }: { searchParams: Promise<{ q?: string; show?: string; review?: string }> }) {
  const { q: rawQ, show = "", review } = await searchParams;
  const q = cleanQuery(rawQ);
  const tab = TABS.some(([k]) => k === show) ? show : "";
  const all = contractRecords();
  const found = all.filter((r) => matchesQuery(q, { text: [r.customerName, r.latest?.data.email, r.latest?.data.phone], orderNumbers: [r.orderNumber] }));
  const rows = found.filter((r) => inTab(r, tab));
  const href = (key: string) => {
    const p = new URLSearchParams();
    if (key) p.set("show", key);
    if (q) p.set("q", q);
    return `/admin/contracts${p.size ? `?${p}` : ""}`;
  };
  const back = href(tab);
  const said = review ? NOTES[review] : undefined;

  return (
    <div className="space-y-5">
      <PageHeader icon="pencil" title="Order form" sub="What customers signed, and who is still waiting.">
        <Link href="/admin/contract" className={btnSecondary}>
          Contract template
        </Link>
      </PageHeader>
      {said && <Notice tone={said.tone}>{said.text}</Notice>}

      <ReviewPanel back={back} />

      {all.length > 0 && <SearchBox q={q} placeholder="Search name, email, phone or order number" />}
      <div className="flex flex-wrap gap-2">
        {TABS.map(([key, label]) => {
          const on = tab === key;
          return (
            <Link
              key={key}
              href={href(key)}
              aria-current={on ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-base font-medium ${on ? "bg-ink text-white" : "border border-rule-2 bg-paper-2 hover:border-ink"}`}
            >
              {label}
              <span className={`rounded-full px-2 text-sm ${on ? "bg-white/20" : "bg-paper-3"}`}>{found.filter((r) => inTab(r, key)).length}</span>
            </Link>
          );
        })}
      </div>

      {all.length === 0 ? (
        <EmptyState title="No contracts yet">Save a customer as a draft. It shows on the review page for the customer to sign.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState title="Nothing found">Try another tab or search.</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {rows.map((r) => (
            <li key={r.orderId} className={`${card} space-y-3 ${r.status === "signed" ? "border-l-4 border-l-ok" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="flex flex-wrap items-center gap-2 text-xl font-medium">
                    <span className="rounded-lg bg-accent-soft px-2 py-0.5 text-base text-accent-deep">{orderNo(r.orderNumber, r.createdAt)}</span>
                    <Link href={`/admin/orders/${r.orderId}`} className="break-words hover:underline">
                      {r.customerName}
                    </Link>
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {r.latest ? `Signed ${fmtDate(r.latest.signedAt)}` : `Saved ${fmtDate(r.when)}`}
                    {r.draft ? " - draft, not sent to a master" : ""}
                    {r.closed ? " - customer closed" : ""}
                  </p>
                </div>
                <span className={`rounded-lg px-2 py-0.5 text-sm font-medium ${r.status === "signed" ? "bg-ok-soft text-ok" : r.status === "changed" ? "bg-amber-100 text-amber-800" : "bg-paper-3"}`}>
                  {r.status === "signed" ? "Approved" : r.status === "changed" ? "Changed since signing" : "Waiting for signature"}
                </span>
              </div>
              {r.showing && <p className="text-base font-medium text-accent-deep">On the review page now.</p>}
              <div className="flex flex-wrap gap-2">
                {r.latest && (
                  <Link href={`/admin/contracts/${r.latest.id}`} className={btnPrimary}>
                    See signed contract
                  </Link>
                )}
                {!r.closed && r.status !== "signed" && !r.showing && (
                  <form action={setReviewOrderAction}>
                    <input type="hidden" name="orderId" value={r.orderId} />
                    <input type="hidden" name="back" value={back} />
                    <button className={btnSecondary}>Show on review page</button>
                  </form>
                )}
              </div>
              {r.earlier.length > 0 && (
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="text-muted">Signed before:</span>
                  {r.earlier.map((c) => (
                    <Link key={c.id} href={`/admin/contracts/${c.id}`} className="link">
                      {fmtDate(c.signedAt)}
                    </Link>
                  ))}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
