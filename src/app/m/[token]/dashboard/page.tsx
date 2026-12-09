import Link from "next/link";
import { ItemFilters } from "@/components/ItemFilters";
import { ItemResult } from "@/components/ItemResult";
import { Icon } from "@/components/Icon";
import { LanguageButton } from "@/components/LanguageButton";
import { PinForm } from "@/components/PinForm";
import { EmptyState, PageTitle, Ruler } from "@/components/ui";
import { itemRows, searchItems, STATUS_TEXT } from "@/lib/item-search";
import { linkState, requireMaster } from "@/lib/master-session";

export const dynamic = "force-dynamic";

/**
 * For a master: his own dashboard, the same as the office sees on /admin/masters/[id] (how many of his items are made,
 * the count in each status, and his item cards with the filters). Only his own orders.
 */
export default async function MasterOwnDashboard({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ q?: string; type?: string; status?: string; due?: string; e?: string }>;
}) {
  const { token } = await params;
  const { q, type, status, due, e } = await searchParams;

  const state = await linkState(token);
  if (state === "invalid") return <p className="text-xl">This link is not valid. Ask the office for a new link.</p>;
  if (state === "need-pin") return <PinForm token={token} error={e} />;

  const master = (await requireMaster(token))!;
  const all = itemRows(master.id);
  const found = searchItems(all, { q, type, status, due });
  const types = [...new Set(all.map((r) => r.itemName))].sort((a, b) => a.localeCompare(b));
  const counts = (["not-started", "in-production", "ready", "shipped"] as const).map((s) => ({ s, n: all.filter((r) => r.status === s).length }));
  const finished = all.filter((r) => r.status === "ready" || r.status === "shipped").length;
  const customers = new Set(all.map((r) => r.orderId)).size;
  const filtered = Boolean(q || type || status || due);

  return (
    <div className="space-y-5">
      <Link href={`/m/${token}`} className="link inline-flex min-h-12 items-center gap-2 text-lg font-medium">
        <Icon name="arrow" className="h-4 w-4 rotate-180 rtl:rotate-0" /> Back
      </Link>
      <header>
        <PageTitle icon="categories" large end={<LanguageButton />}>Dashboard</PageTitle>
        <p className="text-lg">{`${customers} order${customers === 1 ? "" : "s"}, ${all.length} item${all.length === 1 ? "" : "s"}`}</p>
      </header>

      <section className="panel space-y-3" aria-label="Progress">
        <p className="text-lg font-medium">{`${finished} of ${all.length} items made`}</p>
        <Ruler value={finished} total={all.length} label={`${finished} of ${all.length} items made`} />
        <div className="flex flex-wrap gap-2 text-base">
          {counts.map(({ s, n }) => (
            <Link
              key={s}
              href={`/m/${token}/dashboard?status=${s}`}
              className={`inline-flex min-h-12 items-center gap-2 rounded-full border px-4 hover:bg-paper-2 ${status === s ? "border-accent bg-accent-soft text-accent-deep" : "border-rule-2 bg-paper-3"}`}
            >
              <span>{STATUS_TEXT[s]}</span> <b className="font-semibold">{n}</b>
            </Link>
          ))}
        </div>
      </section>

      <ItemFilters action={`/m/${token}/dashboard`} types={types} q={q} type={type} status={status} due={due} large />

      {found.length === 0 ? (
        <EmptyState title={filtered ? "No items match" : "No items yet"}>{filtered ? "Try another word, or press Clear." : "Items from your orders appear here."}</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {found.map((r) => (
            <ItemResult key={r.itemId} row={r} href={`/m/${token}/orders/${r.orderId}`} photoUrl={(id) => `/api/m/${token}/photos/${id}?thumb=1`} />
          ))}
        </ul>
      )}
    </div>
  );
}
