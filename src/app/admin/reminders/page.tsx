import Link from "next/link";
import { Icon } from "@/components/Icon";
import { EmptyState, PageHeader, card, fmtDay } from "@/components/ui";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { remindersList, type Reminder, type ReminderKind } from "@/lib/reminders";

const AMBER = { tag: "bg-[#FEF3C7] text-[#92400E]", tile: "text-[#92400E]", icon: "bg-[#FEF3C7] text-[#92400E]" };
const RED = { tag: "bg-bad-soft text-bad", tile: "text-bad", icon: "bg-bad-soft text-bad" };
const GREEN = { tag: "bg-ok-soft text-ok", tile: "text-ok", icon: "bg-ok-soft text-ok" };

/** The four reasons an order is here, in the order of urgency: the tiles at the top and the colour of each tag. */
const KINDS: { key: ReminderKind; label: string; icon: string; tone: typeof RED; edge: string }[] = [
  { key: "late", label: "Overdue", icon: "alert", tone: RED, edge: "border-l-thread" },
  { key: "soon", label: "Due soon", icon: "calendar", tone: GREEN, edge: "border-l-leaf" },
  { key: "quiet", label: "No update", icon: "clock", tone: AMBER, edge: "border-l-[#F59E0B]" },
  { key: "step", label: "Late steps", icon: "note", tone: AMBER, edge: "border-l-[#F59E0B]" },
];
const kindOf = (key: ReminderKind) => KINDS.find((k) => k.key === key)!;

const has = (r: Reminder, kind: ReminderKind) => r.tags.some((t) => t.kind === kind);

export default async function Reminders({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const everyone = remindersList();
  const chosen = KINDS.find((k) => k.key === show);
  const rows = chosen ? everyone.filter((r) => has(r, chosen.key)) : everyone;

  return (
    <div className="space-y-5">
      <PageHeader icon="reminders" title="Reminders" sub="Tap Remind to open WhatsApp, then press send." />

      {everyone.length === 0 ? (
        <EmptyState title="Nothing to chase">Every order is on track.</EmptyState>
      ) : (
        <>
          <nav aria-label="Show reminders by reason" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {KINDS.map((k) => {
              const n = everyone.filter((r) => has(r, k.key)).length;
              const on = chosen?.key === k.key;
              return (
                <Link
                  key={k.key}
                  href={on ? "/admin/reminders" : `/admin/reminders?show=${k.key}`}
                  aria-current={on ? "true" : undefined}
                  className={`flex items-center gap-3 rounded-2xl border bg-paper-2 p-3 transition-colors hover:border-accent ${on ? "border-accent ring-2 ring-accent" : "border-rule"}`}
                >
                  <span aria-hidden className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${n ? k.tone.icon : "bg-paper-3 text-muted"}`}>
                    <Icon name={k.icon} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-2xl font-medium leading-none ${n ? k.tone.tile : "text-muted"}`}>{n}</span>
                    <span className="block text-sm text-muted">{k.label}</span>
                  </span>
                </Link>
              );
            })}
          </nav>

          <p className="flex flex-wrap items-center justify-between gap-2 text-base text-muted" role="status">
            <span>
              {chosen ? `${chosen.label}: ${rows.length} of ${everyone.length}` : `${everyone.length} ${everyone.length === 1 ? "order" : "orders"} to chase`}, earliest due date first.
            </span>
            {chosen && (
              <Link href="/admin/reminders" className="link font-medium">
                Show all
              </Link>
            )}
          </p>

          {rows.length === 0 && <EmptyState title="Nothing here">No order has this reason now.</EmptyState>}

          <ul className="space-y-3">
            {rows.map((r) => {
              const worst = KINDS.find((k) => has(r, k.key))!;
              const steps = r.tags.filter((t) => t.kind === "step");
              return (
                <li key={r.orderId} className={`${card} relative space-y-3 border-l-4 ${worst.edge}`}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                    <div className="min-w-0 flex-1 basis-64 space-y-2">
                      {/* the link stretches over the whole card (the ::after); the WhatsApp button sits above it */}
                      <Link href={`/admin/orders/${r.orderId}`} className="group flex flex-wrap items-center gap-2 text-xl font-medium leading-snug after:absolute after:inset-0 after:content-['']">
                        <span className="rounded-lg bg-accent-soft px-2 py-0.5 text-base text-accent-deep">#{r.orderNumber}</span>
                        <span className="break-words group-hover:underline">{r.customerName}</span>
                      </Link>
                      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-muted">
                        <span className="flex items-center gap-1.5">
                          <Icon name="masters" className="h-4 w-4" /> {r.masterName}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Icon name="calendar" className="h-4 w-4" /> Due {fmtDay(r.karigarDueDate)}
                        </span>
                      </p>
                      <ul className="flex flex-wrap gap-2" aria-label="Why">
                        {r.tags
                          .filter((t) => t.kind !== "step")
                          .map((t) => (
                            <li key={t.text} className={`rounded-full px-3 py-1 text-sm font-medium ${kindOf(t.kind).tone.tag}`}>
                              {t.text}
                            </li>
                          ))}
                      </ul>
                    </div>
                    <a
                      href={r.link}
                      rel="noreferrer"
                      className="relative z-10 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-2 text-base font-semibold text-white hover:brightness-95 sm:w-auto"
                    >
                      <WhatsAppIcon className="h-5 w-5 shrink-0" />
                      Remind {r.masterName} on WhatsApp
                    </a>
                  </div>
                  {steps.length > 0 && (
                    <div className="space-y-1.5 border-t border-rule pt-3">
                      <p className="text-sm font-medium text-muted">Late steps</p>
                      <ul className="flex flex-wrap gap-2">
                        {steps.map((t, i) => (
                          <li key={`${t.text}-${i}`} className="rounded-lg bg-paper-3 px-2.5 py-1 text-sm text-ink-2">
                            {t.text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {!r.hasNumber && (
                    <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
                      No number saved for {r.masterName}. You can pick the chat yourself.
                      <Link href="/admin/masters" className="link relative z-10 font-medium">
                        Add the number
                      </Link>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
