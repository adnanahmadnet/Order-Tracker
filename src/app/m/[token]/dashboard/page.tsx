import Link from "next/link";
import { Icon } from "@/components/Icon";
import { PinForm } from "@/components/PinForm";
import { PageTitle, Ruler, card, fmtDay } from "@/components/ui";
import { daysUntil } from "@/lib/colour";
import { pendingWork } from "@/lib/item-search";
import { linkState, requireMaster } from "@/lib/master-session";
import { masterDashboard } from "@/lib/orders";
import { cartCandidates } from "@/lib/shipping";

export const dynamic = "force-dynamic";

/** One big number of the dashboard, with its name under it. */
function Stat({ href, n, label, tone = "" }: { href: string; n: number; label: string; tone?: string }) {
  return (
    <Link href={href} className="flex min-h-20 flex-col justify-center rounded-xl border border-rule-2 bg-paper-2 px-3 py-2 hover:bg-paper-3 active:bg-paper-3">
      <span className={`text-3xl font-semibold leading-tight tabular-nums ${n > 0 ? tone : ""}`}>{n}</span>
      <span className="text-sm font-medium leading-tight text-ink-2">{label}</span>
    </Link>
  );
}

/**
 * For a master: his own dashboard. How many orders he has, how many are late, due this week and ready to send, his steps
 * done out of all, the orders that need attention and the items due within 7 days. Only his own orders, and only the
 * Karigar due date; late steps are left out on purpose (a master never sees that a step is late or when it should finish).
 */
export default async function MasterOwnDashboard({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const { token } = await params;
  const { e } = await searchParams;

  const state = await linkState(token);
  if (state === "invalid") return <p className="text-xl">This link is not valid. Ask the office for a new link.</p>;
  if (state === "need-pin") return <PinForm token={token} error={e} />;

  const master = (await requireMaster(token))!;
  const { active } = masterDashboard(master.id);
  const ready = cartCandidates(master.id).length; // finished items waiting to be sent
  const lateOrders = active.filter((o) => o.flags.overdue).length;
  const soonOrders = active.filter((o) => o.flags.dueSoon).length;
  const stepsDone = active.reduce((n, o) => n + o.progress.done, 0);
  const stepsTotal = active.reduce((n, o) => n + o.progress.total, 0);
  // unfinished items due in 0 to 7 days, nearest first (late ones are under Needs attention)
  const dueItems = pendingWork(master.id).filter((p) => {
    const d = daysUntil(p.karigarDueDate);
    return d >= 0 && d <= 7;
  });
  const attention = active.filter((o) => o.flags.overdue || o.flags.stale).sort((a, b) => b.flags.daysOverdue - a.flags.daysOverdue);

  return (
    <div className="space-y-5">
      <Link href={`/m/${token}`} className="link inline-flex min-h-12 items-center gap-2 text-lg font-medium">
        <Icon name="arrow" className="h-4 w-4 rotate-180 rtl:rotate-0" /> Back
      </Link>
      <PageTitle icon="categories" large>Dashboard</PageTitle>

      <section aria-label="Dashboard" className={`${card} space-y-4`}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat href={`/m/${token}`} n={active.length} label="Orders" />
          <Stat href={`/m/${token}/items?due=late`} n={lateOrders} label="Late" tone="text-bad" />
          <Stat href={`/m/${token}/items?due=7`} n={soonOrders} label="Due this week" />
          <Stat href={`/m/${token}/cart`} n={ready} label="Ready to send" tone="text-ok" />
        </div>
        {stepsTotal > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-base font-medium">
              <span>{`Steps ${stepsDone} of ${stepsTotal}`}</span>
              <span className="tabular-nums text-muted">{Math.round((stepsDone / stepsTotal) * 100)}%</span>
            </div>
            <Ruler value={stepsDone} total={stepsTotal} label={`${stepsDone} of ${stepsTotal} steps done`} />
          </div>
        )}
      </section>

      {active.length === 0 && <p className="text-xl">No orders right now.</p>}

      {(attention.length > 0 || dueItems.length > 0) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {attention.length > 0 && (
            <section className={`${card} space-y-1`}>
              <h2 className="flex items-center gap-2 text-xl font-medium">
                <Icon name="reminders" className="h-6 w-6" />
                <span>Needs attention</span>
                <span className="rounded-full bg-bad-soft px-2.5 py-0.5 text-base text-bad">{attention.length}</span>
              </h2>
              <ul className="divide-y divide-rule">
                {attention.map((o) => (
                  <li key={o.id}>
                    <Link href={`/m/${token}/orders/${o.id}`} className="-mx-2 flex min-h-12 flex-wrap items-center justify-between gap-x-3 rounded-lg px-2 py-2 hover:bg-paper-3 active:bg-paper-3">
                      <span className="text-base font-medium">
                        #{o.orderNumber} - <bdi translate="no">{o.customerName}</bdi>
                      </span>
                      <span className="text-base font-medium text-bad">
                        {o.flags.overdue ? `Late by ${o.flags.daysOverdue} day${o.flags.daysOverdue === 1 ? "" : "s"}` : "Please send an update"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {dueItems.length > 0 && (
            <section className={`${card} space-y-1`}>
              <h2 className="flex items-center gap-2 text-xl font-medium">
                <Icon name="calendar" className="h-6 w-6" />
                <span>Due items</span>
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-base text-accent-deep">{dueItems.length}</span>
              </h2>
              <ul className="divide-y divide-rule">
                {dueItems.map((p) => (
                  <li key={p.itemId}>
                    <Link href={`/m/${token}/orders/${p.orderId}`} className="-mx-2 flex min-h-12 flex-wrap items-center justify-between gap-x-3 rounded-lg px-2 py-2 hover:bg-paper-3 active:bg-paper-3">
                      <span className="text-base font-medium">
                        <span>{p.label}</span> - <bdi translate="no">{p.customerName}</bdi>
                      </span>
                      <span className="text-base text-muted">{`Due ${fmtDay(p.karigarDueDate)}`}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
