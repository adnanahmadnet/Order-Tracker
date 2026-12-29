import { AddGroupBox } from "@/components/AddGroupBox";
import { Icon } from "@/components/Icon";
import { ItemGroupHead } from "@/components/ItemGroupHead";
import { SortableCategories } from "@/components/SortableCategories";
import { EmptyState, btnPrimary, input } from "@/components/ui";
import { suggestionsFor } from "@/lib/boutique-catalog";
import { itemRules } from "@/lib/item-rules";
import { listCategoryTree } from "@/lib/templates";
import { WorkspaceCopyNotice } from "@/components/WorkspaceCopy";
import { listWorkspaces } from "@/lib/workspaces";
import { copyGroupAction, copyToWorkspaceAction, createMainAction, createSubAction, deleteCategoryAction, updateCategoryAction } from "./actions";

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

/** Items: the groups (Men, Women...) and the item types in each. Redesigned 21 Dec 2026: tiles, one card per group. */
export default async function Templates({ searchParams }: { searchParams: Promise<{ ws?: string; wsc?: string; wss?: string; wsn?: string }> }) {
  const sp = await searchParams;
  const others = listWorkspaces().filter((w) => !w.current).map((w) => ({ code: w.code || "main", name: w.name }));
  const tree = listCategoryTree();
  const suggest = itemRules().suggest;
  const subs = tree.flatMap((m) => m.subs);
  const noSteps = subs.filter((s) => s.template.stages.length === 0).length;
  return (
    <div className="space-y-5">
      <AddGroupBox title="Items" sub="What you make, in groups. Open an item to edit its form and steps." action={createMainAction} startOpen={tree.length === 0} />
      <WorkspaceCopyNotice ws={sp.ws} copied={sp.wsc} skipped={sp.wss} name={sp.wsn} />

      {tree.length === 0 ? (
        <EmptyState title="No groups yet">Press Add group to start, for example Men or Ladies.</EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat n={tree.length} label={tree.length === 1 ? "group" : "groups"} icon="group" tone="border-accent/30 bg-accent/10 text-accent-deep" />
          <Stat n={subs.length} label={subs.length === 1 ? "item" : "items"} icon="categories" tone="border-ok/30 bg-ok-soft text-ok" />
          <Stat n={noSteps} label="with no steps yet" icon="alert" tone={noSteps ? "border-rule bg-paper-2 text-ink-2" : "border-rule bg-paper-2 text-muted"} />
        </div>
      )}

      <ul className="space-y-5">
        {tree.map((main) => (
          <li key={main.id} className="overflow-hidden rounded-2xl border border-rule bg-paper-2">
            <ItemGroupHead id={main.id} name={main.name} colour={main.colour} count={main.subs.length} update={updateCategoryAction} copy={copyGroupAction} others={others} share={copyToWorkspaceAction} remove={deleteCategoryAction} />

            <div className="p-4">
              {main.subs.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-rule-2 px-4 py-6 text-center text-base text-muted">No items in {main.name} yet. Add the first one below.</p>
              ) : (
                <SortableCategories
                  key={main.subs.map((s) => s.id).join("-")}
                  parentId={main.id}
                  items={main.subs.map((s) => ({
                    id: s.id,
                    name: s.name,
                    colour: s.colour,
                    templateId: s.template.id,
                    fieldCount: s.template.fields.length,
                    stepCount: s.template.stages.length,
                  }))}
                />
              )}
            </div>

            <form action={createSubAction} className="space-y-3 border-t border-rule bg-paper px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="parentId" value={main.id} />
                <input name="name" required placeholder={`New item in ${main.name}, e.g. Kurta`} aria-label={`New item in ${main.name}`} className={`${input} min-w-0 flex-1 basis-48`} />
                <input type="color" name="colour" defaultValue="#64748b" className="h-11 w-14 shrink-0 cursor-pointer rounded-full border border-rule-2 bg-paper-2 p-1" aria-label="Colour" />
                <button className={btnPrimary}>
                  <Icon name="plus" className="h-4 w-4 !text-white" /> Add item
                </button>
              </div>
              {suggest && (
                <details className="group/usual">
                  <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-accent-deep [&::-webkit-details-marker]:hidden">
                    Or pick a usual item
                    <Icon name="chevron" className="h-4 w-4 transition-transform group-open/usual:rotate-180" />
                  </summary>
                  <div className="mt-2 space-y-3 rounded-2xl border border-rule bg-paper-2 p-4">
                    <p className="text-sm text-muted">Press one to add it. A tick means this group already has it. Bold = a main product with the full measurements.</p>
                    {suggestionsFor(
                      main.name,
                      main.subs.map((s) => ({ name: s.name, kind: s.template.kind })),
                    ).map((fam) => (
                      <div key={fam.family} className="space-y-1.5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{fam.family}</p>
                        <div className="flex flex-wrap gap-2">
                          {fam.items.map((it) =>
                            it.have ? (
                              <span key={it.key} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-ok-soft px-3 text-sm text-ink">
                                <span aria-hidden>&#10003;</span> {it.label}
                                <span className="sr-only"> (already added)</span>
                              </span>
                            ) : (
                              <button
                                key={it.key}
                                name="suggest"
                                value={it.key}
                                formNoValidate
                                className={`inline-flex min-h-9 items-center rounded-full border bg-white px-3 text-sm hover:border-accent hover:bg-accent-soft ${it.role === "main" ? "border-ink/40 font-semibold" : "border-rule-2"}`}
                                title={it.role === "main" ? "Main product: carries the full measurements" : "Goes with a main product"}
                              >
                                {it.label}
                              </button>
                            ),
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
