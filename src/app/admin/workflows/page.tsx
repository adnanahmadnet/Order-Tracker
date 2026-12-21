import Link from "next/link";
import { AskFirst } from "@/components/AskFirst";
import { Icon } from "@/components/Icon";
import { EmptyState, Notice, PageHeader, btnDanger, btnPrimary, btnSecondary } from "@/components/ui";
import { stepIconName } from "@/lib/step-icon";
import { listWorkflows } from "@/lib/workflows";
import { deleteWorkflowAction } from "./actions";

export const dynamic = "force-dynamic";

const PHOTO = { none: "", optional: "Image optional", upload: "Image needed", required: "You approve the photo" } as const;
const PHOTO_TONE = { none: "", optional: "bg-paper-3 text-ink-2", upload: "bg-accent-soft text-accent-deep", required: "bg-bad-soft text-bad" } as const;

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

/** The reusable workflows: the steps each kind of item goes through. An item type can use one, or have its own steps. */
export default async function Workflows({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string; synced?: string; kept?: string }> }) {
  const { saved, deleted, synced, kept } = await searchParams;
  const list = listWorkflows();
  const items = new Set(list.flatMap((w) => w.usedBy.map((u) => u.templateId))).size;
  const unused = list.filter((w) => w.usedBy.length === 0).length;
  return (
    <div className="space-y-5">
      <PageHeader icon="note" title="Steps" sub="The steps each kind of item goes through. Make a set once, use it for many items.">
        <Link href="/admin/workflows/new" className={btnPrimary}>
          <Icon name="plus" className="h-4 w-4" /> New steps
        </Link>
      </PageHeader>

      {saved && <Notice tone="success">Saved.{Number(synced) > 0 && ` ${synced} customer item${Number(synced) === 1 ? "" : "s"} already in progress ${Number(synced) === 1 ? "was" : "were"} updated too.`}{Number(kept) > 0 && ` ${kept} customer item${Number(kept) === 1 ? "" : "s"} already in progress kept the old steps.`}</Notice>}
      {deleted && <Notice tone="success">Steps deleted. Items that used them keep their steps.</Notice>}

      {list.length === 0 ? (
        <EmptyState title="No steps yet">Press New steps to make the first set.</EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat n={list.length} label={list.length === 1 ? "set of steps" : "sets of steps"} icon="note" tone="border-accent/30 bg-accent/10 text-accent-deep" />
            <Stat n={items} label={`${items === 1 ? "item uses" : "items use"} them`} icon="categories" tone="border-ok/30 bg-ok-soft text-ok" />
            <Stat n={unused} label="not used by any item" icon="alert" tone={unused ? "border-rule bg-paper-2 text-ink-2" : "border-rule bg-paper-2 text-muted"} />
          </div>

          <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {list.map((w) => {
              const days = w.stages.reduce((n, s) => n + (s.days ?? 0), 0);
              return (
                <li key={w.id} className="flex flex-col overflow-hidden rounded-2xl border border-rule bg-paper-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-paper px-4 py-3">
                    <div className="min-w-0">
                      <h2 className="break-words text-xl font-semibold leading-tight">{w.name}</h2>
                      <p className="mt-0.5 text-sm text-muted">
                        {w.stages.length} {w.stages.length === 1 ? "step" : "steps"}
                        {days > 0 && ` · about ${days} ${days === 1 ? "day" : "days"}`}
                      </p>
                    </div>
                    <Link href={`/admin/workflows/${w.id}`} className={btnSecondary}>
                      <Icon name="pencil" className="h-4 w-4" /> Edit
                    </Link>
                  </div>

                  <ol className="flex-1 px-4 py-4" aria-label="Steps">
                    {w.stages.map((s, i) => {
                      const icon = stepIconName(s.label);
                      return (
                        <li key={s.key} className="relative flex gap-3 pb-4 last:pb-0">
                          {i < w.stages.length - 1 && <span aria-hidden className="absolute bottom-0 left-5 top-10 w-0.5 -translate-x-1/2 bg-rule-2" />}
                          <span className="relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper-3">
                            {icon ? <Icon name={icon} className="h-5 w-5" /> : <span className="text-base font-medium text-ink-2">{i + 1}</span>}
                          </span>
                          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 pt-1.5">
                            <span className="break-words text-base font-medium">
                              <span className="text-muted">{i + 1}.</span> {s.label}
                            </span>
                            {PHOTO[s.photo] && <span className={`rounded-full px-2.5 py-0.5 text-sm ${PHOTO_TONE[s.photo]}`}>{PHOTO[s.photo]}</span>}
                            {s.days ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-paper-3 px-2.5 py-0.5 text-sm text-ink-2">
                                <Icon name="clock" className="h-3.5 w-3.5" /> {s.days} {s.days === 1 ? "day" : "days"}
                              </span>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ol>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule px-4 py-3">
                    <p className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-sm text-muted">
                      {w.usedBy.length === 0 ? (
                        "Not used yet. Choose it in an item's steps."
                      ) : (
                        <>
                          Used by
                          {w.usedBy.map((u) => (
                            <Link key={u.templateId} href={`/admin/templates/${u.templateId}`} className="rounded-full bg-accent-soft px-2.5 py-0.5 font-medium text-accent-deep hover:underline">
                              {u.name}
                            </Link>
                          ))}
                        </>
                      )}
                    </p>
                    <AskFirst label="Delete" question={`Delete ${w.name}? Items using them keep their steps. Customers are not changed.`} className="inline-flex min-h-10 items-center rounded-full px-3 text-sm font-medium text-muted hover:bg-bad-soft hover:text-bad">
                      <form action={deleteWorkflowAction}>
                        <input type="hidden" name="id" value={w.id} />
                        <button className={btnDanger}>Yes, delete</button>
                      </form>
                    </AskFirst>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
