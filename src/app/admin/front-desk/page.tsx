import Link from "next/link";
import { redirect } from "next/navigation";
import { AskFirst } from "@/components/AskFirst";
import { Icon } from "@/components/Icon";
import { CopyLink } from "@/components/CopyLink";
import { SearchBox } from "@/components/SearchBox";
import { OrderEditor } from "@/components/OrderEditor";
import { EmptyState, Notice, PageHeader, btnDanger, btnPrimary, btnSecondary, card, fmtDate, input } from "@/components/ui";
import { APP_URL } from "@/lib/config";
import { isAdmin } from "@/lib/admin-auth";
import { isStudio } from "@/lib/studio-auth";
import { StudioDesk } from "./StudioDesk";
import { deskName, deskToken, listDeskCustomers } from "@/lib/desk";
import { bodyFormFor, deskBody, deskDraftId } from "@/lib/body-measure-settings";
import { cleanQuery, matchesQuery } from "@/lib/list-search";
import { listMasters } from "@/lib/masters";
import { saveOrderAction } from "../actions";
import { orderNo } from "@/lib/order-no";
import { getOrder } from "@/lib/orders";
import { posConnected } from "@/lib/salesplay";
import { syncDeskCustomerSoon } from "@/lib/pos-sync";
import { consultationsOf, studioArrival } from "@/lib/studio";
import { StudioPanel } from "@/components/StudioPanel";
import { WorkspaceMove } from "@/components/WorkspaceMove";
import { unmovableDesk } from "@/lib/desk-move";
import { listWorkspaces } from "@/lib/workspaces";
import { deleteDeskCustomerAction, editDeskCustomerAction, moveDeskCustomerAction, newDeskLinkAction, sendToPosAction, undoMoveDeskAction } from "./actions";

const NOTES: Record<string, { tone: "success" | "error"; text: string }> = {
  "new-link": { tone: "success", text: "New link made. Open it on the tablet; the old one no longer works." },
  edited: { tone: "success", text: "Details saved." },
  deleted: { tone: "success", text: "Sign-in deleted." },
  "in-use": { tone: "error", text: "A customer was started from this sign-in, so it is kept." },
  "pos-sent": { tone: "success", text: "Sent to the POS." },
  "pos-error": { tone: "error", text: "The POS did not take it. The reason is on the card." },
  "pos-off": { tone: "error", text: "The POS is not connected yet." },
  "pos-not-found": { tone: "error", text: "That sign-in was not found." },
  "studio-new": { tone: "success", text: "New person from the studio. Fill in the body measurements and save." },
  "studio-back": { tone: "success", text: "This person was here before. Their details are below." },
  "move-same": { tone: "error", text: "That person is already in this workspace." },
  "move-unknown": { tone: "error", text: "That workspace was not found." },
  "move-not-found": { tone: "error", text: "That sign-in was not found." },
  "move-busy": { tone: "error", text: "Not moved: a customer of theirs has items or was sent to a master." },
  "move-phone": { tone: "error", text: "Not moved: that workspace has this studio visit on another person's card." },
  "move-master": { tone: "error", text: "Not moved: add a master in that workspace first." },
  "move-failed": { tone: "error", text: "Not moved. Nothing was changed; try again." },
  "move-partial": { tone: "error", text: "Copied to that workspace, but the copy here could not be removed. Delete it here by hand." },
  "move-undone": { tone: "success", text: "Moved back to this workspace." },
  "move-back-not-found": { tone: "error", text: "Could not undo: that person is no longer in that workspace." },
  "move-back-busy": { tone: "error", text: "Could not undo: a customer of theirs now has items or was sent to a master there." },
  "move-back-failed": { tone: "error", text: "Could not undo. Open that workspace and move the person back from there." },
};

export default async function FrontDesk({ searchParams }: { searchParams: Promise<{ q?: string; show?: string; note?: string; start?: string; edit?: string; err?: string; made?: string; upd?: string; moved?: string; mto?: string; mname?: string; mm?: string; name?: string; phone?: string; event_date?: string; dept?: string; visit?: string; ref?: string; consent?: string }> }) {
  const sp = await searchParams;
  // the studio's limited sign-in sees a read-only Front desk (the proxy lets it reach only this page)
  if (!(await isAdmin()) && (await isStudio())) return <StudioDesk sp={sp} />;
  const { q: rawQ, show: rawShow, note, start: rawStart, edit: rawEdit, err, made, upd } = sp;
  // the studio's iPad opened this page with a customer in the address: find or make that person and open their form
  let studioError = "";
  if (sp.name || sp.phone) {
    const came = studioArrival({ name: sp.name, phone: sp.phone, event_date: sp.event_date, dept: sp.dept, visit: sp.visit, ref: sp.ref, consent: sp.consent });
    if ("error" in came) studioError = came.error;
    else {
      if (came.created) syncDeskCustomerSoon(came.deskId); // a new person goes to the POS like any sign-in
      redirect(`/admin/front-desk?start=${came.deskId}&note=studio-${came.created ? "new" : "back"}#desk-${came.deskId}`);
    }
  }
  const q = cleanQuery(rawQ);
  const all = listDeskCustomers();
  const visits = consultationsOf(all.map((r) => r.id)); // what the studio app sent about these people
  // the number tiles filter the list: today's sign-ins, people with no customer yet, people with one
  const show = rawShow === "today" || rawShow === "waiting" || rawShow === "started" ? rawShow : "";
  const today = new Date().toDateString();
  const isToday = (r: (typeof all)[number]) => new Date(r.createdAt).toDateString() === today;
  const inShow = (r: (typeof all)[number]) => (show === "today" ? isToday(r) : show === "waiting" ? r.orders.length === 0 : show === "started" ? r.orders.length > 0 : true);
  const rows = all.filter((r) => inShow(r) && matchesQuery(q, { text: [deskName(r), r.email, r.phone, ...visits.filter((v) => v.deskCustomerId === r.id).map((v) => v.ref)], orderNumbers: r.orders.map((o) => o.orderNumber) }));
  const tiles: { icon: string; label: string; n: number; show?: string }[] = [
    { icon: "customers", label: "Signed in", n: all.length },
    { icon: "calendar", label: "Today", n: all.filter(isToday).length, show: "today" },
    { icon: "clock", label: "No customer yet", n: all.filter((r) => r.orders.length === 0).length, show: "waiting" },
    { icon: "check", label: "Customer started", n: all.filter((r) => r.orders.length > 0).length, show: "started" },
  ];
  const link = `${APP_URL}/desk/${deskToken()}`;
  const said = note ? NOTES[note] : undefined;
  const pos = posConnected();
  // the workspace dropdown on each card (only with more than one workspace): who can be moved, and the one just moved
  const spaces = listWorkspaces();
  const here = spaces.find((w) => w.current);
  const others = spaces.filter((w) => !w.current).map((w) => ({ code: w.code || "main", name: w.name }));
  const stuck = spaces.length > 1 ? unmovableDesk(all.map((r) => r.id)) : new Set<number>();
  const movedTo = sp.moved ? spaces.find((w) => (w.code || "main") === sp.mto && !w.current) : undefined;
  const madeOrder = made ? getOrder(Number(made)) : null; // just saved from the form here
  // "Start customer" opens the customer form inside that sign-in's card (?start=ID), so the office stays on this page
  const start = rows.find((r) => r.id === Number(rawStart)) ?? null;
  // the form starts with the body measurements saved last for this person, so they are not typed again
  const startDraft = start ? (start.orders.find((o) => o.id === deskDraftId(start.id)) ?? null) : null; // saving changes this customer
  const bodyForm = bodyFormFor(start ? deskBody(start.id) : null);
  const masters = start ? listMasters().filter((m) => m.active) : [];
  // a link back to this page that keeps the search and the filter (a tile pressed again switches its filter off)
  const keep = (extra: Record<string, string>, to?: string) => {
    const p = new URLSearchParams(extra);
    if (q) p.set("q", q);
    const want = to === undefined ? show : to === show ? "" : to;
    if (want) p.set("show", want);
    return `/admin/front-desk${p.size ? `?${p}` : ""}`;
  };

  // the person just moved away keeps a card here, where they were, with Undo on it (until the page is left)
  const movedName = sp.mname ? sp.mname.slice(0, 130) : "This person";
  const movedCard =
    movedTo && !sp.mm && !start ? (
      <li key="moved" className={`${card} self-start overflow-hidden border-dashed !p-0`}>
        <div className="flex flex-wrap items-center gap-3 bg-ok-soft/50 px-4 py-3 sm:px-5">
          <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ok text-xl font-semibold uppercase text-white">
            {movedName.charAt(0)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="max-w-none break-words text-xl font-semibold leading-tight">{movedName}</h2>
            <p className="flex items-center gap-1.5 text-sm font-medium text-ok">
              <Icon name="check" className="h-4 w-4 text-current" />
              Moved to {movedTo.name}
            </p>
          </div>
          <form action={undoMoveDeskAction}>
            <input type="hidden" name="id" value={Number(sp.moved) || 0} />
            <input type="hidden" name="in" value={movedTo.code || "main"} />
            <button className={btnSecondary}>Undo</button>
          </form>
        </div>
      </li>
    ) : null;

  return (
    <div className="space-y-5">
      {/* the top of the page: what it is, the numbers, and the tablet link in one slim bar. With a customer form open only that sign-in shows. */}
      {start ? (
        <PageHeader icon="clipboard" title="Front desk" sub="People who signed in on the counter tablet." />
      ) : (
        <>
          <header className="overflow-hidden rounded-3xl border border-accent/25 bg-accent-soft/60 shadow-sm">
            <div className="flex flex-wrap items-center gap-4 px-5 py-5 sm:px-6">
              <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent text-white shadow-sm">
                <Icon name="clipboard" className="h-7 w-7 text-white" />
              </span>
              <div className="min-w-[11rem] flex-1">
                <h1 className="page-title">Front desk</h1>
                <p className="page-sub mt-0.5">People who signed in on the counter tablet.</p>
              </div>
              <a href={link} target="_blank" rel="noreferrer" className={`${btnPrimary} w-full justify-center gap-2 sm:w-auto`}>
                <Icon name="plus" className="h-4 w-4 text-current" />
                Open the sign-in form
              </a>
            </div>
            {/* the tablet link: one slim bar */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-accent/20 bg-paper-2/70 px-5 py-3 sm:px-6">
              <span className="text-sm font-semibold uppercase tracking-wider text-muted">Tablet link</span>
              <div className="min-w-0 flex-1 basis-64">
                <CopyLink link={link} />
              </div>
              <AskFirst label="New link" question="Make a new link? The old one stops working on the tablet." className={btnSecondary}>
                <form action={newDeskLinkAction}>
                  <button className={btnPrimary}>Yes, new link</button>
                </form>
              </AskFirst>
            </div>
          </header>

          {/* the numbers; three of them also filter the list */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map((t) => {
              const on = t.show !== undefined && show === t.show;
              const inner = (
                <>
                  <span className="ic-tile grid h-11 w-11 shrink-0 place-items-center rounded-xl">
                    <Icon name={t.icon} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-3xl font-semibold leading-none tabular-nums">{t.n}</span>
                    <span className="mt-1 block text-sm font-medium text-ink-2">{t.label}</span>
                  </span>
                </>
              );
              const cls = `flex min-h-20 items-center gap-3 rounded-2xl border px-4 py-3 shadow-sm ${on ? "border-accent bg-accent-soft ring-2 ring-accent/30" : "border-rule bg-paper-2"}`;
              return t.show === undefined ? (
                <div key={t.label} className={cls}>
                  {inner}
                </div>
              ) : (
                <Link key={t.label} href={keep({}, t.show)} aria-current={on ? "true" : undefined} className={`${cls} hover:border-accent/60`}>
                  {inner}
                </Link>
              );
            })}
          </div>
        </>
      )}
      {!pos && <p className="text-sm text-muted">POS not connected: sign-ins are saved here only.</p>}
      {said && <Notice tone={said.tone}>{said.text}</Notice>}
      {movedTo && sp.mm && (
        <Notice tone="success">
          {sp.mname ? sp.mname.slice(0, 130) : "The person"} was already in {movedTo.name}: the new visit was added to their card there.
        </Notice>
      )}
      {studioError && <Notice tone="error">The studio&apos;s link could not be used: {studioError} Find the person below, or use the sign-in form.</Notice>}
      {madeOrder && (
        <Notice tone="success">
          Customer {orderNo(madeOrder.orderNumber, madeOrder.createdAt)} {upd ? "updated" : "saved"} for {madeOrder.customerName}.{" "}
          <Link href={`/admin/orders/${madeOrder.id}`} className="link font-medium">
            Open the customer
          </Link>
        </Notice>
      )}

      {all.length > 0 && !start && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 basis-72">
            <SearchBox q={q} placeholder="Search name, email, phone, order or reference number" />
          </div>
          <p className="text-sm text-muted">
            {rows.length} of {all.length} shown
            {show && (
              <>
                {" · "}
                <Link href={keep({}, "")} className="link font-medium">
                  Show all
                </Link>
              </>
            )}
          </p>
        </div>
      )}

      {movedCard && (all.length === 0 || rows.length === 0) && <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">{movedCard}</ul>}
      {all.length === 0 ? (
        <EmptyState title="Nobody has signed in yet">Open the tablet link and save the first one.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState title="Nothing found">{show && !q ? "Nobody in this group." : "Try another name, email or number."}</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {movedCard}
          {(start ? [start] : rows).map((r) => {
            const editing = Number(rawEdit) === r.id;
            return (
            <li key={r.id} id={`desk-${r.id}`} className={`${card} flex scroll-mt-4 flex-col overflow-hidden !p-0 ${start?.id === r.id ? "xl:col-span-2" : ""}`}>
              {/* who it is: initial tile, name, when, and the permission to contact */}
              <div className="flex flex-wrap items-center gap-3 border-b border-rule/70 bg-accent-soft/50 px-4 py-3 sm:px-5">
                <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent text-xl font-semibold uppercase text-white">
                  {deskName(r).charAt(0) || "?"}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="max-w-none break-words text-xl font-semibold leading-tight">{deskName(r)}</h2>
                  <p className="text-sm text-muted">Signed in {fmtDate(r.createdAt)}</p>
                </div>
                {/* which workspace this person is in; its menu moves them to another one (only with more than one workspace) */}
                {others.length > 0 && here && start?.id !== r.id && !editing && (
                  <WorkspaceMove id={r.id} here={here.name} others={others} stuck={stuck.has(r.id)} action={moveDeskCustomerAction} />
                )}
              </div>

              <div className="flex flex-1 flex-col space-y-4 p-4 sm:p-5">
              {editing ? (
                <form action={editDeskCustomerAction} className="space-y-3 rounded-2xl border border-accent/30 bg-paper-3/50 p-4">
                  <input type="hidden" name="id" value={r.id} />
                  {start?.id === r.id && <input type="hidden" name="start" value="1" />}
                  <p className="flex items-center gap-2 text-base font-semibold">
                    <Icon name="pencil" className="h-5 w-5" />
                    Edit details
                  </p>
                  {err && <Notice tone="error">{err}</Notice>}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-sm font-medium">First name</span>
                      <input name="firstName" defaultValue={r.firstName} required maxLength={60} className={input} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-medium">Last name</span>
                      <input name="lastName" defaultValue={r.lastName} required maxLength={60} className={input} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-medium">Email</span>
                      <input name="email" type="email" defaultValue={r.email} maxLength={120} className={input} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-medium">Phone</span>
                      <input name="phone" type="tel" defaultValue={r.phone} required maxLength={30} className={input} />
                      <span className="mt-1 block text-sm text-muted">A 10-digit US number.</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button className={btnPrimary}>Save details</button>
                    {/* with this person's form open, Cancel stays on that form */}
                    <Link href={`${keep(start?.id === r.id ? { start: String(r.id) } : {})}#desk-${r.id}`} className={btnSecondary}>
                      Cancel
                    </Link>
                  </div>
                </form>
              ) : (
                <dl className={`grid grid-cols-1 gap-3 ${start?.id === r.id ? "sm:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2"}`}>
                  {(
                    [
                      { icon: "mail", label: "Email", value: r.email, href: r.email ? `mailto:${r.email}` : "" },
                      { icon: "phone", label: "Phone", value: r.phone, href: r.phone ? `tel:${r.phone}` : "" },
                    ] as const
                  ).map((d) => (
                    <div key={d.label} className="flex min-w-0 items-center gap-3 rounded-2xl border border-rule bg-paper-2 px-3.5 py-3">
                      <span className="ic-tile grid h-10 w-10 shrink-0 place-items-center rounded-xl">
                        <Icon name={d.icon} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{d.label}</dt>
                        <dd className="text-lg font-medium leading-snug [overflow-wrap:anywhere]">
                          {d.value ? (
                            <a href={d.href} className="hover:underline">
                              {d.value}
                            </a>
                          ) : (
                            <span className="text-muted">Not given</span>
                          )}
                        </dd>
                      </div>
                    </div>
                  ))}
                </dl>
              )}
              <StudioPanel visits={visits.filter((v) => v.deskCustomerId === r.id)} open={start?.id === r.id} />
              {r.orders.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-base">
                  <span className="text-sm font-semibold uppercase tracking-wider text-muted">{r.orders.length === 1 ? "Customer" : "Customers"}</span>
                  {r.orders.map((o) => (
                    <Link
                      key={o.id}
                      href={`/admin/orders/${o.id}`}
                      className="inline-flex min-h-9 items-center rounded-full border border-accent/30 bg-accent-soft px-3 text-sm font-semibold text-accent-deep hover:bg-accent hover:text-white"
                    >
                      {orderNo(o.orderNumber, o.createdAt)}
                    </Link>
                  ))}
                </div>
              )}
              {pos && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-base">
                  {r.posError ? (
                    <span className="rounded-full bg-bad-soft px-3 py-0.5 text-sm font-medium text-bad">Not in POS</span>
                  ) : r.posSyncedAt ? (
                    <span className="rounded-full bg-ok-soft px-3 py-0.5 text-sm font-medium text-ok">In POS</span>
                  ) : (
                    <span className="rounded-full bg-paper-3 px-3 py-0.5 text-sm font-medium">Not sent to POS yet</span>
                  )}
                  {r.posError ? <span className="text-sm text-bad">{r.posError}</span> : r.posSyncedAt ? <span className="text-sm text-muted">Sent {fmtDate(r.posSyncedAt)}</span> : null}
                  {!r.posError && r.posPoints && Number(r.posPoints) > 0 && <span className="text-sm">Store credit: ${r.posPoints}</span>}
                  <form action={sendToPosAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <button className="link min-h-9 text-sm font-medium">{r.posError ? "Try again" : r.posSyncedAt ? "Send again" : "Send to POS"}</button>
                  </form>
                </div>
              )}
              <div className="-mx-4 -mb-4 !mt-auto flex flex-wrap gap-2 border-t border-rule/70 bg-paper-3/40 px-4 py-3 sm:-mx-5 sm:-mb-5 sm:px-5 [&:not(:last-child)]:mb-0">
                {start?.id !== r.id && (
                  <Link href={`${keep({ start: String(r.id) })}#desk-${r.id}`} className={btnPrimary}>
                    {deskDraftId(r.id) ? "Body measurements" : r.orders.length ? "Start another customer" : "Start customer"}
                  </Link>
                )}
                {!editing && (
                  <Link href={`${keep(start?.id === r.id ? { start: String(r.id), edit: String(r.id) } : { edit: String(r.id) })}#desk-${r.id}`} className={`${btnSecondary} gap-2`}>
                    <Icon name="pencil" className="h-4 w-4 text-current" />
                    Edit
                  </Link>
                )}
                {r.orders.length === 0 && (
                  <AskFirst label="Delete" question={`Delete the sign-in of ${deskName(r)}?`} className={btnSecondary}>
                    <form action={deleteDeskCustomerAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className={btnDanger}>Yes, delete</button>
                    </form>
                  </AskFirst>
                )}
              </div>
              {start?.id === r.id && (
                <div className="border-t border-rule pt-4">
                  {masters.length === 0 ? (
                    <p className="text-lg">
                      Add a master first.{" "}
                      <Link href="/admin/masters" className="link font-medium">
                        Go to Masters
                      </Link>
                    </p>
                  ) : (
                    <OrderEditor
                      desk
                      deskClose={keep({})}
                      deskSaveLabel={startDraft ? `Save changes to ${orderNo(startDraft.orderNumber, startDraft.createdAt)}` : undefined}
                      body={bodyForm}
                      base={{ customerName: deskName(r), customerPhone: r.phone, deskCustomerId: r.id }}
                      action={saveOrderAction}
                      masters={masters.map((m) => ({ id: m.id, name: m.name }))}
                      items={[]}
                      submitLabel="Save customer"
                    />
                  )}
                </div>
              )}
              </div>
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
