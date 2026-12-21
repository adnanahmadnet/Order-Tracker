import Link from "next/link";
import { Icon } from "@/components/Icon";
import { listMasters } from "@/lib/masters";
import { listAdminOrders } from "@/lib/orders";
import { remindersList, type ReminderKind } from "@/lib/reminders";
import { unseenShipmentCount } from "@/lib/shipping";
import { DUE_FILTERS, itemRows, searchItems } from "@/lib/item-search";
import { officeTodo, orderProgress } from "@/lib/stages";
import { daysUntil } from "@/lib/colour";
import { btnPrimary, btnSecondary, fmtDay } from "@/components/ui";

const TONES = {
  accent: { tile: "bg-accent-soft text-accent-deep", edge: "hover:border-accent/60" },
  bad: { tile: "bg-bad-soft text-bad", edge: "hover:border-bad/60" },
  ok: { tile: "bg-ok-soft text-ok", edge: "hover:border-ok/60" },
  warn: { tile: "bg-warning/15 text-ink", edge: "hover:border-warning/70" },
  quiet: { tile: "bg-paper-3 text-muted", edge: "hover:border-rule-2" },
};

/** One number of the day: an icon tile, the count, what it is, and a small line under it. The whole tile is a link. */
function Stat({ href, icon, value, label, note, tone }: { href: string; icon: string; value: number; label: string; note: string; tone: keyof typeof TONES }) {
  const t = TONES[value === 0 && tone !== "accent" ? "quiet" : tone];
  return (
    <Link href={href} className={`flex items-center gap-3.5 rounded-2xl border border-rule bg-paper-2 p-4 transition-colors hover:bg-paper-3/40 ${t.edge}`}>
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${t.tile}`}>
        <Icon name={icon} className="h-6 w-6 text-current" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-3xl font-semibold leading-none">{value}</span>
        <span className="mt-1.5 block text-base font-medium leading-tight">{label}</span>
        <span className="block text-sm leading-tight text-muted">{note}</span>
      </span>
    </Link>
  );
}

/** A card with a title row: icon tile, title, a small line, and a link at the end. */
function Card({ icon, title, sub, more, children, tone = "accent" }: { icon: string; title: string; sub?: string; more?: { href: string; text: string }; children: React.ReactNode; tone?: keyof typeof TONES }) {
  return (
    <section className="flex min-w-0 flex-col rounded-2xl border border-rule bg-paper-2">
      <div className="flex flex-wrap items-center gap-3 border-b border-rule/70 px-5 py-4">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TONES[tone].tile}`}>
          <Icon name={icon} className="h-5 w-5 text-current" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold leading-tight">{title}</h2>
          {sub && <p className="text-sm text-muted">{sub}</p>}
        </div>
        {more && (
          <Link href={more.href} className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent-deep hover:brightness-95">
            {more.text}
            <Icon name="arrow" className="h-3.5 w-3.5 text-current" />
          </Link>
        )}
      </div>
      <div className="flex-1 p-2">{children}</div>
    </section>
  );
}

const ROW = "flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-paper-3";
const TAG: Record<ReminderKind, string> = {
  late: "bg-bad-soft text-bad",
  step: "bg-bad-soft text-bad",
  soon: "bg-warning/15 text-ink",
  quiet: "bg-paper-3 text-ink-2",
};

/** "Late by 3 days", "Due today", "In 4 days" with its colour, for a Karigar due date. */
function dueChip(date: string): { text: string; tone: string } {
  const d = daysUntil(date);
  if (d < 0) return { text: `Late by ${-d} day${d === -1 ? "" : "s"}`, tone: "bg-bad-soft text-bad" };
  if (d === 0) return { text: "Due today", tone: "bg-bad-soft text-bad" };
  if (d === 1) return { text: "Tomorrow", tone: "bg-warning/15 text-ink" };
  return { text: `In ${d} days`, tone: d <= 3 ? "bg-warning/15 text-ink" : "bg-accent-soft text-accent-deep" };
}

/** Home: the day at a glance. Redesigned 21 Dec 2026: a welcome card, four number tiles, then cards for what needs doing. */
export default function Home() {
  const rows = listAdminOrders({ view: "active" });
  const overdue = rows.filter((r) => r.flags?.overdue).length;
  const shipments = unseenShipmentCount();
  const reminders = remindersList();
  const waiting = officeTodo();
  const dueItems = searchItems(itemRows(), { due: "7" }).sort((a, b) => a.karigarDueDate.localeCompare(b.karigarDueDate));
  const masters = listMasters()
    .filter((m) => m.active)
    .map((m) => {
      const mine = rows.filter((r) => r.masterIds.includes(m.id));
      const steps = mine.map((r) => orderProgress(r.id));
      return {
        id: m.id,
        name: m.name,
        customers: mine.length,
        done: steps.reduce((n, s) => n + s.done, 0),
        total: steps.reduce((n, s) => n + s.total, 0),
      };
    });

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-accent/25 bg-accent-soft/60 p-5 sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          <span aria-hidden className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent text-white sm:grid">
            <Icon name="home" className="h-7 w-7 text-white" />
          </span>
          <div className="min-w-0">
            <h1 className="page-title">Dashboard</h1>
            <p className="mt-1 flex items-center gap-2 text-base text-ink-2">
              {rows.length > 0 && <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${overdue === 0 ? "bg-ok" : "bg-bad"}`} />}
              {rows.length === 0
                ? "No customers yet. Add your first one to start the order book."
                : `${rows.length} customer${rows.length === 1 ? "" : "s"} in progress. ${overdue === 0 ? "Nothing is overdue." : `${overdue} ${overdue === 1 ? "is" : "are"} past the due date.`}`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/live" className={btnSecondary}>
            <Icon name="eye" className="h-4 w-4" /> Live board
          </Link>
          <Link href="/admin/orders/new" className={btnPrimary}>
            <Icon name="plus" className="h-4 w-4" /> New customer
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat href="/admin/customers" icon="customers" value={rows.length} label="In progress" note="Customers being made" tone="accent" />
        <Stat href="/admin/reminders?show=late" icon="alert" value={overdue} label="Overdue" note={overdue === 0 ? "Nothing is late" : "Past the Karigar due date"} tone="bad" />
        <Stat href="/admin/shipments" icon="shipments" value={shipments} label="New shipments" note={shipments === 0 ? "None new" : "Sent with the bill"} tone="ok" />
        <Stat href="/admin/reminders" icon="reminders" value={reminders.length} label="To chase" note={reminders.length === 0 ? "All caught up" : "Late or quiet orders"} tone="warn" />
      </div>

      {waiting.length > 0 && (
        <Card icon="pencil" title="Waiting for you" sub="These steps cannot move on until you fill something in." tone="warn">
          <ul>
            {waiting.map((w) => (
              <li key={`${w.orderId}-${w.itemLabel}-${w.stageLabel}`}>
                <Link href={`/admin/orders/${w.orderId}`} className={ROW}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium">
                      <span className="text-muted">#{w.orderNumber}</span> {w.customerName}
                    </span>
                    <span className="block text-sm text-ink-2">
                      {w.itemLabel}, {w.stageLabel}: fill in <b className="font-semibold text-accent-deep">{w.fields.join(", ")}</b>
                    </span>
                  </span>
                  <Icon name="arrow" className="h-4 w-4 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card
          icon="calendar"
          title="Due items"
          sub={DUE_FILTERS.find((d) => d.value === "7")?.label}
          more={dueItems.length > 0 ? { href: "/admin/ordered-items?due=7", text: `See all ${dueItems.length}` } : undefined}
        >
          {dueItems.length === 0 && <p className="px-3 py-6 text-center text-base text-muted">Nothing is due this week.</p>}
          <ul>
            {dueItems.slice(0, 6).map((r) => {
              const chip = dueChip(r.karigarDueDate);
              return (
                <li key={r.itemId}>
                  <Link href={`/admin/orders/${r.orderId}`} className={ROW}>
                    <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-paper-3 text-sm font-semibold uppercase text-ink-2">
                      {r.label.trim().charAt(0)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-medium">{r.customerName}</span>
                      <span className="block truncate text-sm text-muted">
                        {r.label}
                        {r.designNumber ? ` · Design ${r.designNumber}` : ""} · {fmtDay(r.karigarDueDate)}
                      </span>
                    </span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-sm font-medium ${chip.tone}`}>{chip.text}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card icon="reminders" title="Needs attention" sub="Late or quiet orders" more={reminders.length > 0 ? { href: "/admin/reminders", text: `See all ${reminders.length}` } : undefined} tone="bad">
          {reminders.length === 0 && <p className="px-3 py-6 text-center text-base text-muted">Nothing to chase.</p>}
          <ul>
            {reminders.slice(0, 5).map((r) => (
              <li key={r.orderId}>
                <Link href={`/admin/orders/${r.orderId}`} className={`${ROW} items-start`}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium">
                      <span className="text-muted">#{r.orderNumber}</span> {r.customerName}
                      <span className="font-normal text-muted"> · {r.masterName}</span>
                    </span>
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {r.tags.map((t) => (
                        <span key={t.text} className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${TAG[t.kind]}`}>
                          {t.text}
                        </span>
                      ))}
                    </span>
                  </span>
                  <Icon name="arrow" className="mt-1.5 h-4 w-4 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card icon="masters" title="Masters" sub="How far each master's work is" more={{ href: "/admin/masters", text: "All masters" }}>
        {masters.length === 0 && <p className="px-3 py-6 text-center text-base text-muted">No masters yet.</p>}
        <div className="grid grid-cols-1 gap-2 p-1 md:grid-cols-2 xl:grid-cols-3">
          {masters.map((m) => {
            const pct = m.total > 0 ? Math.round((m.done / m.total) * 100) : 0;
            return (
              <Link key={m.id} href={`/admin/masters/${m.id}`} className="rounded-xl border border-rule p-4 transition-colors hover:border-accent/60 hover:bg-paper-3/50">
                <span className="flex items-center gap-3">
                  <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-base font-semibold uppercase text-white">
                    {m.name.trim().charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold">{m.name}</span>
                    <span className="block text-sm text-muted">
                      {m.customers} customer{m.customers === 1 ? "" : "s"}
                    </span>
                  </span>
                  <span className="text-xl font-semibold text-accent-deep">{pct}%</span>
                </span>
                <span className="mt-3 block h-2 overflow-hidden rounded-full bg-paper-3" role="img" aria-label={`${m.name}: ${m.done} of ${m.total} steps done`}>
                  <span className={`block h-full rounded-full ${pct === 100 ? "bg-ok" : "bg-accent"}`} style={{ width: `${pct}%` }} />
                </span>
                <span className="mt-1.5 block text-sm text-muted">{m.total > 0 ? `${m.done} of ${m.total} steps done` : "No steps yet"}</span>
              </Link>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
