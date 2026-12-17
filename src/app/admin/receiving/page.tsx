import Link from "next/link";
import { APP_URL } from "@/lib/config";
import { CopyLink } from "@/components/CopyLink";
import { Icon } from "@/components/Icon";
import { PageHeader, btnPrimary, btnSecondary, input } from "@/components/ui";
import { orderNo } from "@/lib/order-no";
import { listReceivers } from "@/lib/receivers";
import { issues, receivingSummary, type Issue } from "@/lib/receiving";
import { addReceiverAction, reissueReceiverLinkAction, resolveIssueAction, setReceiverActiveAction, setReceiverPinAction } from "./actions";

const SAVED: Record<string, string> = { added: "Employee added. Copy his link and send it to him.", pin: "New code saved.", link: "New link made. The old one stopped working." };
const ERRORS: Record<string, string> = { "no-name": "Write his name.", "no-pin": "Write a code (numbers and letters)." };
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function Stat({ n, label, icon, tone }: { n: number; label: string; icon: string; tone: string }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl border p-4 ${tone}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/70">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div>
        <p className="text-2xl font-semibold leading-none">{n}</p>
        <p className="mt-1 text-sm leading-tight">{label}</p>
      </div>
    </div>
  );
}

/** The issues of one customer, one card. */
function CustomerIssues({ list }: { list: Issue[] }) {
  const x = list[0];
  return (
    <li className="overflow-hidden rounded-2xl border border-rule bg-paper-2">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-paper px-4 py-2.5">
        <p className="text-lg font-semibold">
          <bdi>{x.customer}</bdi> <span className="text-base font-normal text-muted">{orderNo(x.orderNumber, x.createdAt)}</span>
        </p>
        <Link href={`/admin/orders/${x.orderId}?item=${x.itemId}#item-${x.itemId}`} className="link text-sm">Open customer</Link>
      </div>
      <ul className="divide-y divide-rule">
        {list.map((d) => (
          <li key={d.checkId} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-base">
                <span className="font-semibold"><bdi>{d.item}</bdi></span> <span className="text-muted">&middot;</span> <bdi>{d.label}</bdi>
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-base">
                {d.missing ? (
                  <span className={`rounded-full px-2.5 py-0.5 ${d.resolved ? "bg-paper-3" : "bg-bad-soft text-bad"}`}>Sent by the master, <b>not found</b> when it arrived</span>
                ) : (
                  <span className="rounded-full bg-paper-3 px-2.5 py-0.5">Ordered <b><bdi>{d.ordered}</bdi></b></span>
                )}
                {d.received && (
                  <>
                    <Icon name="arrow" className="h-4 w-4 text-muted" />
                    <span className={`rounded-full px-2.5 py-0.5 ${d.resolved ? "bg-paper-3" : "bg-bad-soft text-bad"}`}>Received <b><bdi>{d.received}</bdi></b></span>
                  </>
                )}
                <span className="text-sm text-muted">{d.by ? <>by <bdi>{d.by}</bdi>, </> : null}{day(d.checkedAt)}</span>
              </p>
              {d.note && (
                <p className={`mt-2 flex items-start gap-2 rounded-xl px-3 py-2 text-base ${d.resolved ? "bg-paper-3" : "bg-bad-soft"}`}>
                  <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-bad" />
                  <span className="whitespace-pre-wrap"><bdi>{d.note}</bdi></span>
                </p>
              )}
            </div>
            <form action={resolveIssueAction}>
              <input type="hidden" name="checkId" value={d.checkId} />
              <input type="hidden" name="on" value={d.resolved ? "0" : "1"} />
              <input type="hidden" name="back" value={d.resolved ? "/admin/receiving?show=done" : "/admin/receiving"} />
              <button className={d.resolved ? btnSecondary : `${btnPrimary}`}>
                {d.resolved ? "Open again" : <><Icon name="check" className="h-4 w-4" /> Dealt with</>}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </li>
  );
}

export default async function Receiving({ searchParams }: { searchParams: Promise<{ e?: string; saved?: string; show?: string }> }) {
  const { e, saved, show } = await searchParams;
  const done = show === "done";
  const all = issues(false);
  const list = all.filter((x) => x.resolved === done);
  const openCount = all.filter((x) => !x.resolved).length;
  const groups = [...Map.groupBy(list, (x) => x.orderId).values()];
  const staff = listReceivers();
  const sum = receivingSummary();
  const seg = (on: boolean) => `flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-medium ${on ? "bg-side text-white" : "text-ink-2 hover:bg-paper-3"}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Issues Raised" sub="Problems the receiving employee found when items arrived." icon="alert" />
      {saved && SAVED[saved] && <p className="rounded-2xl bg-ok-soft px-4 py-2.5 font-medium text-ok">{SAVED[saved]}</p>}
      {e && ERRORS[e] && <p className="rounded-2xl bg-bad-soft px-4 py-2.5 font-medium text-bad">{ERRORS[e]}</p>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat n={openCount} label={openCount === 1 ? "issue to look at" : "issues to look at"} icon="alert" tone={openCount ? "border-bad/40 bg-bad-soft text-bad" : "border-rule bg-paper-2 text-muted"} />
        <Stat n={sum.itemsWaiting} label={`${sum.itemsWaiting === 1 ? "item" : "items"} waiting (${sum.customersWaiting} ${sum.customersWaiting === 1 ? "customer" : "customers"})`} icon="box" tone="border-accent/30 bg-accent/10 text-accent-deep" />
        <Stat n={sum.receivedToday} label="received today" icon="check" tone="border-ok/30 bg-ok-soft text-ok" />
        <Stat n={staff.filter((s) => s.active).length} label="receiving staff" icon="masters" tone="border-rule bg-paper-2 text-ink-2" />
      </div>

      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Issues raised</h2>
          <nav className="flex gap-1 rounded-full border border-rule-2 bg-paper p-1" aria-label="Issues">
            <Link href="/admin/receiving" className={seg(!done)}>
              To look at {openCount > 0 && <span className={`rounded-full px-2 ${!done ? "bg-white text-side" : "bg-bad text-white"}`}>{openCount}</span>}
            </Link>
            <Link href="/admin/receiving?show=done" className={seg(done)}>Dealt with</Link>
          </nav>
        </div>
        {groups.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-paper py-8 text-center text-muted">
            <Icon name="check" className="h-8 w-8" />
            <p className="text-base">{done ? "Nothing dealt with yet." : "No issues. What arrived matches the orders."}</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {groups.map((g) => (
              <CustomerIssues key={g[0].orderId} list={g} />
            ))}
          </ul>
        )}
      </section>

      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Receiving staff</h2>
            <p className="text-sm text-muted">Each one opens his own link and types his code. He sees only the receiving screen.</p>
          </div>
        </div>

        {staff.length > 0 && (
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {staff.map((s) => (
              <li key={s.id} className={`space-y-3 rounded-2xl border p-4 ${s.active ? "border-rule bg-paper-2" : "border-dashed border-rule-2 bg-paper opacity-80"}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-lg font-semibold text-accent-deep">{s.name.trim().charAt(0).toUpperCase()}</span>
                    <div className="min-w-0">
                      <p className="truncate text-lg font-semibold"><bdi>{s.name}</bdi></p>
                      <p className={`flex items-center gap-1.5 text-sm ${s.active ? "text-ok" : "text-muted"}`}>
                        <span className={`h-2 w-2 rounded-full ${s.active ? "bg-ok" : "bg-muted"}`} /> {s.active ? "Active" : "Inactive, his link does not open"}
                      </p>
                    </div>
                  </div>
                  <form action={setReceiverActiveAction}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="active" value={s.active ? "0" : "1"} />
                    <button className={`${btnSecondary} !min-h-10 !px-3 text-sm`}>{s.active ? "Deactivate" : "Activate"}</button>
                  </form>
                </div>
                {s.active && <CopyLink link={`${APP_URL}/r/${s.token}`} />}
                <div className="flex flex-wrap gap-2">
                  <form action={setReceiverPinAction} className="flex min-w-0 flex-1 basis-56 gap-2">
                    <input type="hidden" name="id" value={s.id} />
                    <input name="pin" required placeholder="New code" aria-label={`New code for ${s.name}`} autoComplete="off" className={`${input} min-w-0 flex-1 bg-white`} />
                    <button className={btnSecondary}>Set code</button>
                  </form>
                  <form action={reissueReceiverLinkAction} title="The old link stops working">
                    <input type="hidden" name="id" value={s.id} />
                    <button className={btnSecondary}>New link</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}

        <details className="group/add rounded-2xl border border-dashed border-rule-2 bg-paper" open={staff.length === 0}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-medium text-accent-deep">
            <Icon name="plus" className="h-5 w-5" /> Add an employee
          </summary>
          <form action={addReceiverAction} className="flex flex-wrap gap-2 border-t border-rule px-4 py-3">
            <input name="name" required placeholder="Name" aria-label="Name" className={`${input} min-w-0 flex-1 basis-40 bg-white`} />
            <input name="pin" required placeholder="Code (e.g. 1234A)" aria-label="Code" autoComplete="off" className={`${input} min-w-0 flex-1 basis-40 bg-white`} />
            <button className={btnPrimary}>Add</button>
          </form>
        </details>
      </section>
    </div>
  );
}
